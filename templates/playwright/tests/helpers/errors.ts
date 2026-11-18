// Shared file from developer-guidelines/templates/playwright — change it there,
// not in the project, and copy it back into every project that uses it.

import { Page, expect } from '@playwright/test';

/**
 * Text patterns that indicate a TYPO3 or PHP error page.
 */
const ERROR_PATTERNS = [
  'Oops, an error occurred!',
  'Uncaught TYPO3 Exception',
  'TYPO3 Exception',
  'PHP Fatal error',
  'PHP Warning:',
  'PHP Notice:',
  '500 Internal Server Error',
] as const;

/**
 * Asserts that the page does not display a TYPO3 error, PHP exception,
 * or generic server error. Call this after page.goto() in every test.
 *
 * It does not prove that a plugin rendered anything — pair it with a positive
 * assertion on an element the plugin itself outputs.
 */
export async function expectNoError(page: Page): Promise<void> {
  for (const pattern of ERROR_PATTERNS) {
    await expect(page.locator('body'), `Page must not contain: "${pattern}"`).not.toContainText(
      pattern,
    );
  }
}
