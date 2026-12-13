import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4189'

export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.js',
  workers: 2,
  use: { baseURL, reducedMotion: 'reduce', screenshot: 'only-on-failure' },
  webServer: {
    command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4189 --strictPort',
    env: { DATEPOP_DB: ':memory:' },
    url: baseURL,
    reuseExistingServer: false,
  },
})
