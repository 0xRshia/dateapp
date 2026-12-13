import { defineConfig } from '@playwright/test'

import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// The preview and the real admin CLI need to share a fresh database.
if (!process.env.DATEPOP_TEST_DIRECTORY) {
  const directory = mkdtempSync(join(tmpdir(), 'datepop-browser-'))
  process.env.DATEPOP_TEST_DIRECTORY = directory
  process.on('exit', () => rmSync(directory, { recursive: true, force: true }))
}

const baseURL = 'http://127.0.0.1:4189'

export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.js',
  workers: 2,
  use: { baseURL, reducedMotion: 'reduce', screenshot: 'only-on-failure' },
  webServer: {
    command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4189 --strictPort',
    env: { DATEPOP_DB: join(process.env.DATEPOP_TEST_DIRECTORY, 'test.sqlite') },
    url: baseURL,
    reuseExistingServer: false,
  },
})
