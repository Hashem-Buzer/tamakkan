// Server only: call this from a server action or route, never a client component.
// The token lives in .env (listed in .gitignore). Never prefix it with NEXT_PUBLIC_.
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import { query } from "@anthropic-ai/claude-agent-sdk";
import { BookingDraft } from "./schema";

// It only drafts. The form shows the draft, the subscriber presses Book,
// and POST /api/bookings still checks capacity (409 when full).
export async function draftFromText(text: string, token: string | undefined): Promise<BookingDraft> {
  // Guard first: an empty token would make replaceAll below insert "[token]" between every character.
  if (!token) throw new Error("No Claude token. Run claude setup-token and put it in .env.");
  const home = await mkdtemp(join(tmpdir(), "draft-"));
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 60_000);
  // env replaces the whole environment. Windows child processes also need SystemRoot,
  // and use USERPROFILE and TEMP instead of HOME. Test on a Windows laptop before class.
  const win = process.platform === "win32"
    ? { SystemRoot: process.env.SystemRoot, USERPROFILE: home, TEMP: home, TMP: home }
    : {};
  try {
    for await (const msg of query({
      // The model has no clock: without today's date, "next Tuesday" has no answer.
      prompt: [
        `Today is ${new Date().toISOString().slice(0, 10)}.`,
        "Spaces: Room 1 (12 seats), Room 2 (6 seats), Open area (40 desks).",
        "Fill only what the sentence says. Leave everything else null and list it in missing.",
        "",
        text,
      ].join("\n"),
      options: {
        outputFormat: { type: "json_schema", schema: z.toJSONSchema(BookingDraft, { target: "draft-7" }) },
        abortController: ctl,
        cwd: home,
        settingSources: [],
        env: { PATH: process.env.PATH, HOME: home, ...win, CLAUDE_CODE_OAUTH_TOKEN: token },
      },
    })) {
      if (msg.type === "result" && msg.subtype === "success" && !msg.is_error && msg.structured_output) {
        return BookingDraft.parse(msg.structured_output); // never trust raw model output
      }
    }
    throw new Error("The model returned no valid booking draft.");
  } catch (e) {
    if (ctl.signal.aborted) throw new Error("The draft took longer than 60 seconds. Try again.");
    throw new Error(String(e).replaceAll(token, "[token]")); // scrub the token from every error
  } finally {
    clearTimeout(timer);
    await rm(home, { recursive: true, force: true }); // the temporary home is really thrown away
  }
}
