// Project file — copied from developer-guidelines/templates/playwright as a
// starting point. The paths and the live domain are project-specific.

/**
 * URL map for test pages. Never hardcode paths inside spec files.
 *
 * Usage in tests:
 *   import { url } from '../helpers/urls';
 *   await page.goto(url('home'));
 *
 * Entry format:
 *   - string                         → same path on DDEV and Live
 *   - { ddev: string; live: string } → different paths per environment
 *
 * Only add an object entry when DDEV and Live actually differ (e.g. after a
 * slug migration). Everything else is a plain string.
 */

// Adjust: the host name of the live site.
const LIVE_HOST = 'example.com';

const isLive = (process.env['BASE_URL'] ?? '').includes(LIVE_HOST);

type PathEntry = string | { ddev: string; live: string };

const paths = {
  home: '/',
} satisfies Record<string, PathEntry>;

/**
 * Languages of the site — one test per language, see playwright.md
 * → Multilingual pages. Remove entries the project does not have.
 */
export const languages = [{ label: 'Default', prefix: '' }] as const;

/**
 * Returns the correct path for the current target environment.
 */
export function url(key: keyof typeof paths): string {
  const entry: PathEntry = paths[key];
  if (typeof entry === 'string') return entry;
  return isLive ? entry.live : entry.ddev;
}
