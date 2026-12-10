/**
 * Per-user limit on booking drafts: 10 drafts per 10 minutes.
 *
 * Every draft spawns the Claude Code CLI and costs tokens, so one account
 * must not be able to run it in a loop. Each request counts when it starts,
 * whatever its outcome, so a burst sent at the same time cannot slip past.
 *
 * Kept in memory, like server/middleware/sign-in-limit.ts: it resets when the
 * server restarts and is not shared between servers. The map holds at most
 * maxKeys users; every request re-inserts its key at the end, so the first
 * entry is always the one used longest ago and is dropped first.
 *
 * Put it after requireUser, so the key is always a real user id.
 */

import { createMiddleware } from 'hono/factory'
import type { SignedInEnv } from '@/server/middleware/session'

const windowMs = 10 * 60 * 1000
const limit = 10
const maxKeys = 10_000

const runs = new Map<string, number[]>()

/** Drops expired entries from the front; stops at the first live one. */
function forget(now: number) {
  for (const [key, times] of runs) {
    if (now - times[times.length - 1] < windowMs) break
    runs.delete(key)
  }
}

export const draftLimit = createMiddleware<SignedInEnv>(async (c, next) => {
  const key = c.var.user.id
  const now = Date.now()
  forget(now)
  const times = (runs.get(key) ?? []).filter((t) => now - t < windowMs)

  if (times.length >= limit) {
    // The oldest run still counted is the one whose expiry frees a try.
    const freeAt = times[times.length - limit] + windowMs
    const wait = Math.max(1, Math.ceil((freeAt - now) / 1000))
    c.header('Retry-After', String(wait))
    return c.json(
      {
        error: 'too_many_drafts' as const,
        message: 'Too many drafts. Wait a few minutes and try again.',
      },
      429
    )
  }

  runs.delete(key)
  runs.set(key, [...times, now])
  while (runs.size > maxKeys) {
    const oldest = runs.keys().next().value
    if (oldest === undefined) break
    runs.delete(oldest)
  }
  await next()
})
