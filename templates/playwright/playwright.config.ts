// Project file — copied from developer-guidelines/templates/playwright as a
// starting point. Adjust DEFAULT_BASE_URL and ENV_FILE; keep the rest in line
// with the template so projects stay comparable.

import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

// Adjust: the DDEV URL of the project.
const DEFAULT_BASE_URL = 'https://example.ddev.site';

// Adjust: the dotenv file TYPO3 reads in the local context. Playwright reads
// it too, so secrets shared with the application (MAILCATCHER_API_TOKEN …)
// live in one place and stay out of Git. Variables already set in the shell
// win over the file.
const ENV_FILE = '.env';
if (existsSync(ENV_FILE)) {
  process.loadEnvFile(ENV_FILE);
}

/**
 * BASE_URL overrides the target, e.g.:
 *   BASE_URL=https://example.com npm test
 */
const baseUrl = process.env['BASE_URL'] ?? DEFAULT_BASE_URL;

export default defineConfig({
  testDir: './tests',

  // Each spec file runs in its own worker
  fullyParallel: true,

  // Fail the CI build if test.only() was left in the code
  forbidOnly: !!process.env['CI'],

  // Retry once — catches cold-start timeouts; a real regression fails twice
  retries: 1,

  // One worker locally (easier to follow), more in CI
  workers: process.env['CI'] ? 2 : 1,

  // HTML report — open with: npm run test:report
  reporter: [['html', { open: 'never' }]],

  use: {
    baseURL: baseUrl,

    // DDEV serves a locally trusted certificate; a fresh machine may lack the CA
    ignoreHTTPSErrors: baseUrl.includes('.ddev.site'),

    // Shows exactly what the browser saw
    screenshot: 'only-on-failure',

    // Helps diagnose transient failures
    video: 'on-first-retry',
  },

  projects: [
    {
      name: 'Desktop Chrome',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: 'Mobile Safari',
      use: { ...devices['iPhone 13'] },
    },
  ],

  expect: {
    // Tolerates sub-pixel rendering differences (anti-aliasing, fonts)
    toHaveScreenshot: {
      maxDiffPixelRatio: 0.002,
    },
  },
});
