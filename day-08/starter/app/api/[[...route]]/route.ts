// Next.js hands every /api/... request to the Hono app in server/routers.
// Routes are written there, not here.
import { handle } from 'hono/vercel'
import { app } from '@/server/routers'

export const GET = handle(app)
export const POST = handle(app)
export const PUT = handle(app)
export const PATCH = handle(app)
export const DELETE = handle(app)
