// Day 7: Playwright for an Astro portfolio. Copy to the root of your portfolio repo.
// Local: builds the site and serves it on Astro's preview port, 4321.
// Live site: BASE_URL=https://your-name.vercel.app npx playwright test
import { defineConfig } from "@playwright/test";

const live = process.env.BASE_URL;

export default defineConfig({
  testDir: "./tests",
  use: {
    baseURL: live ?? "http://localhost:4321",
    viewport: { width: 390, height: 844 }, // a phone first
  },
  webServer: live
    ? undefined
    : { command: "npm run build && npm run preview", url: "http://localhost:4321", reuseExistingServer: true },
});
