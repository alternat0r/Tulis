import { defineConfig } from '@playwright/test'

// A port of its own and no reuse: another project's preview server must never be tested by mistake.
export default defineConfig({
  testDir: 'tests/e2e',
  use: { baseURL: 'http://localhost:4629', channel: process.env.CI ? undefined : 'chrome', viewport: { width: 1360, height: 860 } },
  webServer: { command: 'npm run build && npm run preview -- --port 4629 --strictPort', url: 'http://localhost:4629', reuseExistingServer: false },
})
