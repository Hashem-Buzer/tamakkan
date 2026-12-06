import { defineConfig } from "drizzle-kit";

// drizzle-kit reads .env through Node's loader: run it with npm run db:generate / db:migrate.
process.loadEnvFile?.(".env");

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL! },
});
