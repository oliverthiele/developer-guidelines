// Project file — copied from developer-guidelines/templates/playwright as a
// starting point. The selectors are project-specific.

import { Page } from '@playwright/test';

// Adjust: selectors of third-party overlays the project cannot suppress at
// the source via window.__playwright (see fixtures.ts).
const FLOATING_ELEMENT_SELECTORS = ['.cookie-banner', '#cookiebanner', '.cc-banner'];

// Adjust: the page footer, tested in isolation as an element screenshot.
const PAGE_FOOTER_SELECTOR = 'footer';

async function hide(page: Page, selectors: string[]): Promise<void> {
  await page.evaluate((selectorList) => {
    for (const selector of selectorList) {
      for (const element of document.querySelectorAll(selector)) {
        if (element instanceof HTMLElement) {
          element.style.display = 'none';
        }
      }
    }
  }, selectors);
}

/**
 * Hides fixed-position floating elements (cookie banner …).
 * Use for element-scoped screenshots, where hideOverlays() would hide the
 * element under test itself.
 */
export async function hideFloatingElements(page: Page): Promise<void> {
  await hide(page, FLOATING_ELEMENT_SELECTORS);
}

/**
 * Hides floating elements and the page footer for full-page screenshots.
 */
export async function hideOverlays(page: Page): Promise<void> {
  await hide(page, [...FLOATING_ELEMENT_SELECTORS, PAGE_FOOTER_SELECTOR]);
}
