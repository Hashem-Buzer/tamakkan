import { z } from 'zod'

/**
 * Server settings, checked once. Server code only: never import this from a
 * page marked 'use client'.
 */
const serverEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).optional(),
  DATABASE_URL: z.string({
    error: 'DATABASE_URL is not set. Copy .env.example to .env first.',
  }),
})

export const serverEnv = serverEnvSchema.parse(process.env)
