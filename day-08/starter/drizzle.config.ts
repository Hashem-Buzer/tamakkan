import { defineConfig } from 'drizzle-kit'

// drizzle-kit does not read .env by itself: load it here.
process.loadEnvFile?.('.env')

export default defineConfig({
  // A folder, not a file: drizzle-kit reads every table in server/db/schema/.
  schema: './server/db/schema',
  out: './server/db/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? '',
  },
})
