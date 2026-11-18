// Shared file from developer-guidelines/templates/playwright — change it there,
// not in the project, and copy it back into every project that uses it.

import { test as base, expect } from '@playwright/test';

/**
 * Custom test fixture that injects window.__playwright = true before any
 * page script runs. Components can check this flag to skip UI elements that
 * interfere with visual regression tests (scroll-to-top buttons, modals…).
 *
 * Import `test` and `expect` from this file in every spec, never directly
 * from '@playwright/test'.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(() => {
      (window as unknown as Record<string, unknown>)['__playwright'] = true;
    });
    await use(page);
  },
});

export { expect };
