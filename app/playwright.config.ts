import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { defineConfig, devices } from '@playwright/test'

// E2E runs against the production bundle: the built client served by the bundled server,
// with a throwaway database. `E2E_SKIP_BUILD=1 npm run e2e` reuses the last build;
// `E2E_PORT=8801` runs beside another copy (several worktrees at once).
const PORT = Number(process.env.E2E_PORT ?? 8787)
const ORIGIN = `http://localhost:${PORT}`

// The config is evaluated in the runner and in every worker: create the temp dir once.
process.env.KD_E2E_DATA_DIR ??= mkdtempSync(path.join(tmpdir(), 'kd-e2e-'))

const build = process.env.E2E_SKIP_BUILD ? '' : 'npm run build && npm run build:server && '

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: process.env.CI ? 1 : 0, // GitHub's machines are slow; one that only passes the second time is listed as flaky
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  outputDir: 'test-results',
  use: {
    baseURL: ORIGIN,
    ...devices['Desktop Chrome'],
    // Service workers only where a test opts in (pwa.spec.ts): elsewhere they'd hide
    // requests from the page and make the offline tests depend on cache warm-up.
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'e2e', testIgnore: /perf\.spec\.ts/ },
    // Timings are only meaningful with the machine to itself: runs after the rest, alone, and not on GitHub.
    ...(process.env.CI ? [] : [{ name: 'perf', testMatch: /perf\.spec\.ts/, dependencies: ['e2e'], fullyParallel: false }]),
  ],
  webServer: {
    command: `${build}node --experimental-sqlite --import ./tests/e2e/tone.mjs dist/server/index.mjs`,
    url: `${ORIGIN}/healthz`,
    timeout: 300_000, // builds the app first
    reuseExistingServer: false,
    stdout: 'ignore',
    stderr: 'pipe',
    env: {
      NODE_ENV: 'production',
      PORT: String(PORT),
      RP_ID: 'localhost',
      ORIGIN,
      MAX_USERS: '1000', // every test signs up its own account
      ADMIN_TOKEN: 'e2e-admin-link-token-0123456789abcdef', // tests/e2e/admin.spec.ts
      DATA_DIR: process.env.KD_E2E_DATA_DIR,
      CONTENT_DIR: './content',
      WEB_DIR: './dist/web',
    },
  },
})
