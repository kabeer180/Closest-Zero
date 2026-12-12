import { defineConfig, devices } from '@playwright/test';

// BASE_PATH=/Closest-Zero/ runs the same tests against a GitHub Pages-style sub-path build.
const base = process.env.BASE_PATH ?? '/';

// End-to-end tests run against the production build, because offline mode and
// the service worker only exist there.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:4173${base}`,
    trace: 'off',
  },
  projects: [{ name: 'android', use: { ...devices['Pixel 7'] } }],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: `http://localhost:4173${base}`,
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
