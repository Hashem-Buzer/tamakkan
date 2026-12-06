/**
 * Columns every table repeats. Spread them into a table so each one is
 * timestamped the same way:
 *
 *   export const spaces = pgTable('spaces', { ...columns, ...timestamps })
 */

import { timestamp } from 'drizzle-orm/pg-core'

export const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
}
