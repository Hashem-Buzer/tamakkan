/**
 * Root API router. Every request to /api/... arrives here.
 *
 * Each domain gets its own router file beside this one and is mounted below:
 *
 *   import { bookingsRouter } from './bookings'
 *   .route('/bookings', bookingsRouter)
 *
 * Input schemas (Zod) live in server/validation/<domain>.ts.
 */

import { Hono } from 'hono'

export const app = new Hono()
  .basePath('/api')
  .get('/health', (c) => c.json({ ok: true }))
  // The mock API. It answers 200 to everything and saves nothing.
  // Cycle 1 replaces it with a real, validated endpoint.
  .all('*', (c) => c.json({ ok: true }, 200))

export type AppType = typeof app
