import { defineConfig, devices } from '@playwright/test';
import dotenv from 'dotenv';

// Load .env.local for correct Supabase credentials
dotenv.config({ path: '.env.local' });

export default defineConfig({
  testDir: './e2e/tests',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: 'line',
  use: {
    baseURL: "http://localhost:3000",
    trace: 'on-first-retry',
    env: {
      PLAYWRIGHT_TEST: 'true',
    },
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        channel: 'chrome',
      },
    },
  ],
});
