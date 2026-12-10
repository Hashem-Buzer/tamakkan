/**
 * POST /api/bookings/draft: turns a sentence into a booking draft.
 *
 * It only drafts. Nothing is booked here: the form shows the draft, the
 * subscriber checks it and presses Book, and POST /api/bookings still checks
 * the date, the capacity and the limits.
 *
 * The app books per day. The draft's space becomes spaceId (matched to an
 * active space by name) and its date becomes date. start, end and people go
 * into the booking note as text on the client.
 *
 * Mounted before /bookings in server/routers/index.ts.
 */

import { zValidator } from '@hono/zod-validator'
import { asc, eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import {
  DraftConfigError,
  DraftInvalidError,
  DraftTimeoutError,
  draftFromText,
} from '@/lib/ai/booking-draft'
import { db, spaces } from '@/server/db'
import { serverEnv } from '@/server/env'
import { draftLimit } from '@/server/middleware/draft-limit'
import { type AppEnv, requireUser, session } from '@/server/middleware/session'
import { requireVerified } from '@/server/middleware/verified'
import { todayInLibya } from '@/server/validation/bookings'

const draftRequestSchema = z.object({
  text: z
    .string({ error: 'Type what you want to book' })
    .trim()
    .min(1, 'Type what you want to book')
    .max(500, 'Keep it under 500 characters'),
})

export const bookingDraftRouter = new Hono<AppEnv>().post(
  '/',
  // Same order as POST /api/bookings: 401, then 403, then the limit, then
  // field errors.
  session,
  requireUser,
  requireVerified,
  draftLimit,
  zValidator('json', draftRequestSchema, (result, c) => {
    if (!result.success) {
      const { fieldErrors } = z.flattenError(result.error)
      return c.json({ error: 'validation' as const, fieldErrors }, 400)
    }
  }),
  async (c) => {
    const { text } = c.req.valid('json')
    const rows = await db
      .select({ id: spaces.id, name: spaces.name, capacity: spaces.capacity })
      .from(spaces)
      .where(eq(spaces.active, true))
      .orderBy(asc(spaces.name))
    if (rows.length === 0) {
      return c.json(
        { error: 'no_spaces' as const, message: 'No spaces to book yet.' },
        503
      )
    }

    try {
      const { draft, usage } = await draftFromText({
        text,
        token: serverEnv.CLAUDE_CODE_OAUTH_TOKEN,
        spaces: rows.map((s) => ({ name: s.name, seats: s.capacity })),
        today: todayInLibya(),
      })
      const match = rows.find(
        (s) => s.name.toLowerCase() === draft.space?.toLowerCase()
      )
      return c.json({ draft, spaceId: match?.id ?? null, usage }, 200)
    } catch (e) {
      // Every message below is already scrubbed of the token by draftFromText.
      if (e instanceof DraftConfigError) {
        return c.json(
          { error: 'draft_unavailable' as const, message: e.message },
          503
        )
      }
      if (e instanceof DraftTimeoutError) {
        return c.json(
          { error: 'draft_timeout' as const, message: e.message },
          504
        )
      }
      // The full reason goes to the server log only.
      console.error('[draft]', e instanceof Error ? e.message : 'unknown error')
      if (e instanceof DraftInvalidError) {
        return c.json(
          {
            error: 'draft_invalid' as const,
            message: 'Could not read that as a booking. Try other words.',
          },
          502
        )
      }
      return c.json(
        {
          error: 'draft_failed' as const,
          message: 'The draft failed. Try again or fill the form yourself.',
        },
        502
      )
    }
  }
)
