import { defineConfig, devices } from '@playwright/test';

/**
 * E2E acceptance tests (section 14) against Local mode.
 * Local mode syncs "two devices" through localStorage + BroadcastChannel, which only reach
 * pages of the same browser context — so each test opens its two roles as two pages of one
 * context (exactly like two windows of one browser at the pitch).
 */
const PORT = 4179;

export default defineConfig({
  testDir: 'e2e',
  timeout: 45_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    ...devices['Pixel 7'],
    baseURL: `http://localhost:${PORT}/`,
    locale: 'kk-KZ',
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
    trace: 'off',
  },
  projects: [{ name: 'mobile-chromium', use: { browserName: 'chromium' } }],
  webServer: {
    command: `npx vite build --logLevel warn && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    // empty keys → Local mode, whatever .env.local says
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' },
  },
});
