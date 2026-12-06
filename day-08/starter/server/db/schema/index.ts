/**
 * Schema barrel: one file per table, re-exported here.
 *
 * To add a table:
 *   1. Write it in its own file: server/db/schema/spaces.ts
 *   2. Re-export it below:       export * from './spaces'
 *   3. Run npm run db:generate, read the SQL, then npm run db:migrate
 *
 * Cycle 1, exercise 1: write the spaces and bookings tables, one file each.
 * A space has a name, a kind (seat, desk, meeting room) and a capacity.
 * Choose the id type (uuid or integer) and write down why in a comment.
 */

export {}
