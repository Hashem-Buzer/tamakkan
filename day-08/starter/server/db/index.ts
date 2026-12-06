/**
 * Database client (Drizzle + PostgreSQL).
 *
 * Import tables and the client from here, never from a schema file directly:
 *
 *   import { bookings, db } from '@/server/db'
 *   const rows = await db.select().from(bookings)
 */

import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import { serverEnv } from '@/server/env'
import * as schema from './schema'

export * from './schema'
export { schema }

type Database = ReturnType<typeof drizzle<typeof schema>>

// `next dev` reloads this file on almost every request. Without this cache each
// reload opens a new connection pool and PostgreSQL runs out of connections.
const globalForDb = globalThis as unknown as { db?: Database }

export const db: Database =
  globalForDb.db ?? drizzle(postgres(serverEnv.DATABASE_URL), { schema })

if (serverEnv.NODE_ENV !== 'production') globalForDb.db = db
