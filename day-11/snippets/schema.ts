import { z } from "zod";

// One 360 Space booking, drafted from a sentence the subscriber typed.
// The same fields as POST /api/bookings. null means the sentence did not say it.
export const BookingDraft = z.object({
  space: z.enum(["Room 1", "Room 2", "Open area"]).nullable(),
  date: z.iso.date().nullable(), // 2026-12-15
  start: z.iso.time().nullable(), // 10:00
  end: z.iso.time().nullable(), // 13:00
  people: z.number().int().positive().nullable(),
  missing: z.array(z.string()), // what to ask the subscriber, e.g. "end time"
});
export type BookingDraft = z.infer<typeof BookingDraft>;
