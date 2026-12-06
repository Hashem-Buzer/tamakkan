import { Hono } from "hono";
import { handle } from "hono/vercel";

// Every request to /api/... arrives here. Hono routes it.
const app = new Hono().basePath("/api");

// The mock API. It answers 200 to everything and saves nothing.
// Cycle 1 replaces it with a real, validated endpoint.
app.all("*", (c) => c.json({ ok: true }, 200));

export const GET = handle(app);
export const POST = handle(app);
