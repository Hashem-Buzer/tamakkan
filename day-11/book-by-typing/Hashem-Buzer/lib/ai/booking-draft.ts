// Server only: call this from a server route or a script, never from a
// component marked 'use client'. The token lives in .env (git-ignored).
// Never prefix it with NEXT_PUBLIC_.
//
// It only drafts. The form shows the draft, the subscriber presses Book, and
// POST /api/bookings still checks capacity (409 when full).

import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { query } from '@anthropic-ai/claude-agent-sdk'
import { z } from 'zod'
import { type BookingDraft, bookingDraftSchema } from './booking-draft-schema'

export type DraftSpace = { name: string; seats: number }

export type DraftUsage = {
  /** Prompt tokens, cache reads and cache writes included. */
  inputTokens: number
  outputTokens: number
  /** The SDK's estimate, not a bill. */
  costUsd?: number
  durationMs: number
  model?: string
}

export type DraftResult = { draft: BookingDraft; usage: DraftUsage }

export type DraftOptions = {
  text: string
  token: string | undefined
  spaces: DraftSpace[]
  /** Today as YYYY-MM-DD, in Libya time for the app. */
  today: string
  /** Weekday name of today, e.g. "Thursday". Worked out from today if left out. */
  weekday?: string
  timeoutMs?: number
  /**
   * Eval only. The app route never sets this. When true and there is no
   * token, the CLI keeps the developer's own HOME and USERPROFILE, so it uses
   * the Claude Code login already on this machine. Everything else stays the
   * same (temporary cwd, no settings, no tools).
   */
  useLocalLogin?: boolean
}

/** No token in .env: the route answers 503. */
export class DraftConfigError extends Error {
  name = 'DraftConfigError'
}

/** The model took too long: the route answers 504. */
export class DraftTimeoutError extends Error {
  name = 'DraftTimeoutError'
}

/** The model answered, but not with a valid draft: the route answers 502. */
export class DraftInvalidError extends Error {
  name = 'DraftInvalidError'
}

const weekdayFormat = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  timeZone: 'UTC',
})

function weekdayOf(day: string) {
  return weekdayFormat.format(new Date(`${day}T00:00:00Z`))
}

function buildPrompt(
  text: string,
  spaces: DraftSpace[],
  today: string,
  weekday: string
) {
  const spaceList = spaces.map((s) => `${s.name} (${s.seats} seats)`)
  return [
    // The model has no clock: without today's date, "next Tuesday" has no answer.
    `Today is ${weekday}, ${today}.`,
    // Any other date the model sees (its own clock, a system prompt) loses.
    'Use only this date as today, even if you know a different current date.',
    `Spaces: ${spaceList.join(', ')}.`,
    '',
    'Turn the booking request below into a draft. Rules:',
    '- Fill only what the sentence says. Leave everything else null and list it in missing.',
    '- Use a space name exactly as written in the list above, or null.',
    '- Dates are YYYY-MM-DD. Times are 24-hour HH:MM.',
    `- Count relative dates from today (${today}): "tomorrow" is today plus one day, "the day after tomorrow" is plus two.`,
    '- A weekday name means the next day with that name after today.',
    '- Vague times such as "morning", "afternoon" or "closing" stay null.',
    '- A duration gives an end time: "from 10 for two hours" means start 10:00, end 12:00.',
    '- Times 1 to 7 without am or pm mean the afternoon (3 means 15:00).',
    '- If the end is before the start, never swap them: keep start, leave end null and add "end time" to missing.',
    '- A desk or hot desk means the open area.',
    '- people is 1 only when the sentence asks for a single desk, such as "a desk" or "a desk for me". Otherwise leave it null unless a number is given.',
    '- The request may be in English, Arabic or Libyan dialect. Write missing in English.',
    '',
    'Request:',
    text,
  ].join('\n')
}

/** Lists Zod issues as "path: message", never the model's raw text. */
function describeIssues(error: z.ZodError) {
  return error.issues
    .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
    .join('; ')
}

export async function draftFromText({
  text,
  token,
  spaces,
  today,
  weekday = weekdayOf(today),
  timeoutMs = 60_000,
  useLocalLogin = false,
}: DraftOptions): Promise<DraftResult> {
  const localLogin = useLocalLogin && !token
  // Guard first: an empty token would make replaceAll below insert "[token]"
  // between every character.
  if (!token && !localLogin) {
    throw new DraftConfigError(
      'No Claude token. Run claude setup-token and put CLAUDE_CODE_OAUTH_TOKEN in .env.'
    )
  }
  const scrub = (message: string) =>
    token ? message.replaceAll(token, '[token]') : message

  const schema = bookingDraftSchema(spaces.map((s) => s.name))
  const home = await mkdtemp(join(tmpdir(), 'draft-'))
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), timeoutMs)

  // env replaces the whole environment. Windows child processes also need
  // SystemRoot, and use USERPROFILE and TEMP instead of HOME. With the local
  // login (eval only) HOME and USERPROFILE stay real, so the CLI finds the
  // developer's existing sign-in.
  const userHome = localLogin ? process.env.HOME : home
  const win =
    process.platform === 'win32'
      ? {
          SystemRoot: process.env.SystemRoot,
          USERPROFILE: localLogin ? process.env.USERPROFILE : home,
          TEMP: home,
          TMP: home,
        }
      : {}
  const env = {
    PATH: process.env.PATH,
    HOME: userHome,
    ...win,
    ...(token ? { CLAUDE_CODE_OAUTH_TOKEN: token } : {}),
  }

  // The abort signal alone does not stop a reply that is already on its way:
  // a result can still arrive after the timeout. Race the call against the
  // timer, so the timeout always wins and the caller never waits longer.
  const timedOut = new Promise<never>((_, reject) => {
    ctl.signal.addEventListener('abort', () => reject(new Error('aborted')))
  })
  timedOut.catch(() => {})

  const running = run()
  try {
    return await Promise.race([timedOut, running])
  } catch (e) {
    if (ctl.signal.aborted) {
      throw new DraftTimeoutError(
        `The draft took longer than ${Math.round(timeoutMs / 1000)} seconds. Try again.`
      )
    }
    // Scrub the token from every error, our own included.
    const message = scrub(e instanceof Error ? e.message : String(e))
    if (e instanceof DraftInvalidError) throw new DraftInvalidError(message)
    throw new Error(message)
  } finally {
    clearTimeout(timer)
    // The temporary home is really thrown away. Retry, because on Windows the
    // CLI may hold it for a moment, and never let a failed cleanup replace the
    // real result (a draft, or a 504).
    const cleanup = () =>
      rm(home, {
        recursive: true,
        force: true,
        maxRetries: 5,
        retryDelay: 200,
      }).catch(() => {
        console.error('[draft] could not remove the temporary home folder')
      })
    if (ctl.signal.aborted) {
      // After a timeout the CLI is still shutting down and holds the folder.
      // Remove it once the call has ended, without making the caller wait.
      void running.then(cleanup, cleanup)
    } else {
      await cleanup()
    }
  }

  async function run(): Promise<DraftResult> {
    for await (const msg of query({
      prompt: buildPrompt(text, spaces, today, weekday),
      options: {
        outputFormat: {
          type: 'json_schema',
          schema: z.toJSONSchema(schema, { target: 'draft-7' }),
        },
        abortController: ctl,
        cwd: home,
        settingSources: [],
        env,
        // No built-in tools: it only reads one sentence and fills a form.
        tools: [],
        // A few turns leave room for a structured output retry, no more.
        maxTurns: 3,
        persistSession: false,
      },
    })) {
      if (msg.type !== 'result') continue

      const inputTokens =
        msg.usage.input_tokens +
        msg.usage.cache_creation_input_tokens +
        msg.usage.cache_read_input_tokens
      const usage: DraftUsage = {
        inputTokens,
        outputTokens: msg.usage.output_tokens,
        costUsd: msg.total_cost_usd,
        durationMs: msg.duration_ms,
        // The CLI can call more than one model in a run. Report the one that
        // wrote the most, which is the one that drafted the booking.
        model: Object.entries(msg.modelUsage).sort(
          (a, b) => b[1].outputTokens - a[1].outputTokens
        )[0]?.[0],
      }
      // Stretch goal: one line per run, so the cost of each draft is visible.
      console.log(
        `draft: ${usage.inputTokens} in / ${usage.outputTokens} out tokens, $${(usage.costUsd ?? 0).toFixed(4)}, ${usage.durationMs} ms`
      )

      if (msg.subtype === 'error_max_structured_output_retries') {
        throw new DraftInvalidError(
          'The model did not return a booking draft in the right shape.'
        )
      }
      if (msg.subtype !== 'success' || msg.is_error) {
        throw new Error(`The draft failed (${msg.subtype}).`)
      }
      // Never trust raw model output.
      const parsed = schema.safeParse(msg.structured_output)
      if (!parsed.success) {
        throw new DraftInvalidError(
          `The model returned an invalid booking draft: ${describeIssues(parsed.error)}`
        )
      }
      return { draft: parsed.data, usage }
    }
    throw new DraftInvalidError('The model returned no booking draft.')
  }
}
