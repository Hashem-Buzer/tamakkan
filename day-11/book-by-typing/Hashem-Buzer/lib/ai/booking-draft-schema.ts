import { z } from 'zod'

/**
 * One 360 Space booking, drafted from a sentence the subscriber typed.
 * Same shape as the course schema (day-11/snippets/schema.ts). null means
 * the sentence did not say it.
 *
 * The space names are passed in at runtime: the app uses the active spaces
 * from the database, the eval uses the course's Room 1 / Room 2 / Open area.
 *
 * The app books per day, so only space and date go into POST /api/bookings.
 * start, end and people are written into the booking note as text.
 */
export function bookingDraftSchema(spaceNames: readonly string[]) {
  const [first, ...rest] = spaceNames
  if (first === undefined) {
    throw new Error('bookingDraftSchema needs at least one space name.')
  }
  return z.object({
    space: z.enum([first, ...rest]).nullable(),
    date: z.iso
      .date()
      .nullable()
      .describe('YYYY-MM-DD, counted from the today given in the prompt'), // 2026-12-15
    start: z.iso.time().nullable(), // 10:00
    end: z.iso.time().nullable(), // 13:00
    people: z.number().int().positive().nullable(),
    missing: z.array(z.string()), // what to ask the subscriber, e.g. "end time"
  })
}

export type BookingDraftSchema = ReturnType<typeof bookingDraftSchema>
export type BookingDraft = z.infer<BookingDraftSchema>
