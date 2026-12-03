---
title: Playwright
scope: testing
applies_to:
  - "**/*.spec.ts"
  - "**/playwright.config.*"
see_also: ["testing.md", "typo3/integrator.md"]
---
# Playwright Guidelines

Patterns and conventions for Playwright tests in TYPO3 projects.

For QA workflow, tool detection, and execution order see `testing.md`.

---

## Directory structure

```
tests/
  functional/          functional tests — no screenshots
  visual/              visual regression tests — screenshots committed to git
  helpers/             shared utilities imported by all specs
    fixtures.ts        custom test fixture (window.__playwright injection)
    page-setup.ts      overlay hiding helpers
    urls.ts            URL map with DDEV/Live environment handling
    errors.ts          expectNoError() for TYPO3/PHP error detection
    mailcatcher.ts     optional — mail capture check, see "Testing mail"
```

Start from [`templates/playwright/`](../templates/playwright/README.md), not from
a copy out of another project. Its README says which files are shared — copied
unchanged and changed only in the template — and which are starting points the
project adjusts.

Always import `test` and `expect` from `helpers/fixtures.ts`, not directly from
`@playwright/test`. The custom fixture injects `window.__playwright` before any
page script runs.

---

## Custom fixture — `window.__playwright`

```typescript
// helpers/fixtures.ts
export const test = base.extend({
    page: async ({page}, use) => {
        await page.addInitScript(() => {
            (window as unknown as Record<string, unknown>)['__playwright'] = true;
        });
        await use(page);
    },
});
```

The flag is injected via `addInitScript()` — it is present before any page
JavaScript executes. Frontend components check this flag to suppress UI elements
that interfere with visual snapshots (scroll-to-top buttons, modals, etc.):

```javascript
// In the component JS:
if (!window.__playwright) {
    showScrollToTopButton();
}
```

Use `window.__playwright` for suppression at the source. Use CSS `display: none`
via `page.evaluate()` only for third-party elements where source access is not
possible (e.g. cookie banners).

---

## Hiding overlays before screenshots

Two helper functions handle different screenshot scopes:

```typescript
// helpers/page-setup.ts

// Use for full-page screenshots — hides cookie banner AND footer
hideOverlays(page)

// Use for element-scoped screenshots — hides only cookie banner
// (so the element under test is not accidentally hidden)
hideFloatingElements(page)
```

Rule: always call the appropriate helper between `page.goto()` and
`expect(page).toHaveScreenshot()`. Never skip it — overlays will cause false
positives on every run.

---

## Visual regression tests

```typescript
import {test, expect} from '../helpers/fixtures';
import {hideOverlays} from '../helpers/page-setup';

test.describe('Homepage', () => {
    test('English — full page', async ({page}) => {
        await page.goto('/', {waitUntil: 'networkidle'});
        await hideOverlays(page);
        await expect(page).toHaveScreenshot('home-en.png', {fullPage: true});
    });
});
```

Rules:

- Always use `waitUntil: 'networkidle'` for pages with AJAX-driven components
  (Vue apps, lazy-loaded content). Without it, the screenshot is taken before
  rendering is complete.
- On static pages without AJAX, prefer `waitUntil: 'domcontentloaded'` or wait
  for a specific locator (`page.locator('...').waitFor()`) — `networkidle` can
  cause flaky tests on CI when external resources (fonts, tracking) respond slowly.
- Always use `{ fullPage: true }` for full-page screenshots.
- Omit `{ fullPage: true }` for element-scoped screenshots (the locator already
  defines the crop area).

### Element screenshot (isolation)

Test unstable elements (SVGs, complex CSS) in isolation as element screenshots
rather than full-page. This avoids false positives in unrelated tests while
still
catching regressions in the element itself.

```typescript
import {hideFloatingElements} from '../helpers/page-setup';

test('Footer — element screenshot', async ({page}) => {
    await page.goto('/', {waitUntil: 'networkidle'});
    await hideFloatingElements(page);    // not hideOverlays — footer must stay visible

    const footer = page.locator('#pagefooter');
    await expect(footer).toHaveScreenshot('footer.png');
});
```

### State isolation before screenshots

Clear persistent state (localStorage, sessionStorage, cookies) before tests that
involve components retaining state across runs:

```typescript
test('Initial state — no filters selected', async ({page}) => {
    await page.addInitScript(() => localStorage.clear());

    await page.goto('/product-selector', {waitUntil: 'networkidle'});
    await hideOverlays(page);
    await expect(page).toHaveScreenshot('product-selector-initial.png', {fullPage: true});
});
```

### Reference screenshots

Reference screenshots are stored in `*.spec.ts-snapshots/` next to the spec file
and committed to Git.

Filename pattern: `{name}-{viewport-project}-{os}.png`
Example: `home-de-Desktop-Chrome-darwin.png`

Regenerate references after intentional visual changes:

```bash
npm run test:update
```

Commit the updated snapshots together with the code change that caused them.

---

## Functional tests

Functional tests verify behavior without screenshots. Always call
`expectNoError()`
after `page.goto()` to catch TYPO3 and PHP error pages before the actual
assertion.

```typescript
import {test, expect} from '../helpers/fixtures';
import {url} from '../helpers/urls';
import {expectNoError} from '../helpers/errors';

test.describe('Product detail', () => {
    test('Detail page — heading and key data are present', async ({page}) => {
        await page.goto(url('productDetail'), {waitUntil: 'networkidle'});

        await expectNoError(page);

        await expect(page.locator('h1')).toContainText('Expected heading');
        await expect(page.locator('[data-js="productSerialNumber"]')).toBeVisible();
    });
});
```

**`expectNoError()` alone does not prove a plugin works.** **Basis: observed** —
a plugin that lost its registration renders nothing at all: no exception, no
error page, and the test stays green. Every spec that covers a plugin therefore
needs a **positive** assertion as well — an element the plugin itself renders:

```typescript
await expectNoError(page);
await expect(page.locator('.myextension-list')).toBeVisible();
```

Not the frame TYPO3 wraps around the content element
(`.frame-type-myextension_list`): the content element layout renders it, along
with the header and the spacing, whatever the plugin outputs. An empty plugin
still leaves a visible frame, and the assertion stays green.

### 404 and error status tests

Test error responses explicitly via the return value of `page.goto()`:

```typescript
test('Unknown record — returns 404 without PHP exception', async ({page}) => {
    const response = await page.goto('/record/00000000-0000-0000-0000-000000000000');

    expect(response?.status()).toBe(404);
    await expectNoError(page);    // confirms no PHP exception is shown on the error page
});
```

### Multilingual pages

Generate one test per language instead of testing the default language only —
see `testing.md` → *Multilingual Sites* for why. Keep the language list next to
the paths in `helpers/urls.ts`:

```typescript
// helpers/urls.ts
export const languages = [
    {label: 'English', prefix: ''},
    {label: 'German', prefix: '/de'},
] as const;
```

```typescript
import {languages, url} from '../helpers/urls';

for (const language of languages) {
    test(`${language.label} — detail page renders its related data`, async ({page}) => {
        const response = await page.goto(language.prefix + url('productDetail'));

        expect(response?.status()).toBe(200);
        await expectNoError(page);
        await expect(page.locator('[data-js="productCategory"]')).not.toBeEmpty();
    });
}
```

Where the content is meant to be the same in every language, compare counts
rather than texts:

```typescript
test('Product list — same number of items in every language', async ({page}) => {
    const counts: number[] = [];
    for (const language of languages) {
        await page.goto(language.prefix + url('productList'));
        counts.push(await page.locator('[data-js="productItem"]').count());
    }

    expect(new Set(counts).size).toBe(1);
});
```

Assert the status code explicitly: an Extbase error on a translated page is often
a plain 500 or 400, and only the translated variant returns it.

### Bug regression tests

Link every regression test to its origin in the file-level comment block:

```typescript
/**
 * Regression for bug #1234567: MyAction threw PageNotFoundException
 * ("No configuration specified.") when no `config` argument was present.
 */
```

This makes it possible to trace why a test exists and whether it can be removed
if the underlying code is later refactored.

---

## Reading a run's result

**Never truncate the output positionally.** `tail -n` on a Playwright run is the
one shortcut that reliably produces a wrong conclusion: the line reporter prints
the *titles of the failed tests* after the counts, so a truncated view shows a
list of test names and the number of passes, while the `failed` line scrolls
away. A red run then reads exactly like a green one.

Grep for the summary instead:

```bash
npx playwright test 2>&1 | grep -E '^\s+[0-9]+ (failed|passed|skipped|flaky)'
```

A run is green only when **no `failed` line appears**. `N passed` on its own
proves nothing — it is equally consistent with a run in which a dozen tests
failed.

The same applies to reading a failure in detail: filter for what carries the
information rather than cutting at a position.

```bash
npx playwright test --reporter=list 2>&1 | grep '✘'   # which tests failed
npx playwright test 2>&1 | grep -E '^\s+Error:'      # why they failed
```

This matters most when a test run is being used as evidence — "no regression
from this change" is a claim, and a truncated result does not support it.

---

## Testing mail — ask before sending

A form is worth an end-to-end test, and a form usually sends mail. Whenever a
test triggers that path, **something must be capturing the mail before the test
runs** — on a staging system cloned from live, the recipients in that form are
real people.

The rule is not which tool: Playwright, Cypress or anything else that can hold
the browser and read an API will do. The rule is the order.

1. Ask whether mail is being captured.
2. Skip the test if it is not.
3. Only then submit the form.

Never invert 1 and 3. A test that submits first and checks afterwards has
already sent the mail by the time it finds out.

### Ask the application, not the catcher

The question is not "is a catcher running?" but "will **this application**
send the mail out?". Only the application knows where its transport points. A
catcher that is up and empty looks exactly like a catcher the application never
talks to — while the mail leaves through the real SMTP server.

So the check must:

- come from the application, or from something that reads its mail
  configuration;
- be answerable **while capturing is off** — a check that only replies when
  active can never report "off" or "on but not wired up";
- decide on the answer's **content**, not on the HTTP status. A status route
  that answers in every state returns 200 when it reports "mail is being sent"
  just as well.

Skipping is the right outcome when the check fails: a test that cannot run
safely has not found a defect.

### Which catcher

Any catcher that meets the check above will do. The common choices differ in
where they can run:

| Catcher | Where it fits | The check |
|---|---|---|
| Mailpit (DDEV built-in) | local DDEV | Mailpit cannot see the application's configuration. Restrict sending tests to the DDEV base URL, and make sure the DDEV configuration routes `MAIL` to it |
| A catcher inside the application | DDEV, staging, a live system right after go-live | the application reports its own transport state |

A catcher as a separate service needs its own container or port on every
system it runs on. On staging and live systems that is often not available —
and those are the systems where form definitions matter most: since TYPO3 v14.2
form definitions can be stored in the database
([#108653](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.2/Feature-108653-DatabaseStorageForFormExtension.html)),
so the form an editor built exists only on that system and can only be tested
there.

### `ot-mailcatcher`

**Basis:** verified against `oliverthiele/ot-mailcatcher` 0.9.0
**Tooling:** [`oliverthiele/ot-mailcatcher`](https://packagist.org/packages/oliverthiele/ot-mailcatcher)
— a TYPO3 extension: captures each mail as its own file, answers a
token-protected status route in every state, and can deliver a wrongly captured
mail to its real recipients afterwards. No additional service, container or
open port.

`GET /_mailcatcher/api/status` answers **200 whether the catcher is on or off**
(404 only without a valid token). Branch on `mailIsBeingSent`:

```ts
const response = await request.get('/_mailcatcher/api/status', {
    headers: {'X-Mailcatcher-Token': process.env.MAILCATCHER_API_TOKEN ?? ''},
});
const status = response.ok() ? await response.json() : null;
// No answer, or an answer saying mail goes out — either way, do not send.
test.skip(status === null || status.mailIsBeingSent !== false, 'Mail is not being captured');
```

Wrong — `response.ok()` alone is true for a switched-off catcher too, and the
test sends real mail:

```ts
if (!response.ok()) test.skip();
```

The template [`templates/playwright/tests/helpers/mailcatcher.ts`](../templates/playwright/tests/helpers/mailcatcher.ts)
wraps the check (`checkMailCapture()`) and the message routes
(`findCapturedMails()`, `deleteCapturedMails()`). Give each run its own
recipient address (`uniqueTestAddress()`), so the filter finds exactly the mails
this test triggered, and delete them one by one afterwards — deleting all mails
is refused in a Production context.

One mail per file matters more than it sounds: a form finisher that sends a
receiver notification *and* a sender confirmation produces two mails in one
request, and a catcher appending both to a single `mbox` file leaves no reliable
boundary to tell them apart again.

---

## TYPO3/PHP error detection — `expectNoError()`

```typescript
// helpers/errors.ts
const ERROR_PATTERNS = [
    'Oops, an error occurred!',
    'Uncaught TYPO3 Exception',
    'TYPO3 Exception',
    'PHP Fatal error',
    'PHP Warning:',
    'PHP Notice:',
    '500 Internal Server Error',
] as const;

export async function expectNoError(page: Page): Promise<void> {
    for (const pattern of ERROR_PATTERNS) {
        await expect(page.locator('body'), `Page must not contain: "${pattern}"`).not.toContainText(pattern);
    }
}
```

Call `expectNoError()` in every test after `page.goto()` — both in functional
and in visual tests where rendering depends on backend data.

TYPO3 Admin Panel: disable it for the test user via TSconfig (`admPanel = 0`).
If active, TYPO3 injects additional markup and styles that break visual
regression tests.

---

## URL management — `helpers/urls.ts`

Centralise all test URLs in `helpers/urls.ts`. Never hardcode paths inside spec
files.

```typescript
const paths = {
    home: '/',
    productList: '/products',
    productDetail: '/products/example-product',
} satisfies Record<string, PathEntry>;

export function url(key: keyof typeof paths): string { ...
}
```

When DDEV and Live use different slugs (e.g. after a slug migration), use the
object form:

```typescript
productDetail: {
    ddev: '/products/example-product',
    live: '/en/products/example-product',
}
```

Default to a plain string — only use the object form when paths actually differ.

---

## Test naming

```
test.describe('Component or page name', () => {
    test('Subject — variant or state', ...)
})
```

Examples:

- `'English — full page'`
- `'Footer — element screenshot'`
- `'Detail page — heading and key data are present'`
- `'Unknown record — returns 404 without PHP exception'`

The describe label names the feature. The test label names the specific case and
distinguishes it from sibling tests in the same describe block.

---

## Playwright config

Key settings in `playwright.config.ts`:

| Setting             | Value             | Reason                                                     |
|---------------------|-------------------|------------------------------------------------------------|
| `fullyParallel`     | `true`            | each spec file runs in its own worker                      |
| `retries`           | `1`               | catches cold-start timeouts; a real regression fails twice |
| `workers`           | `1` local, `2` CI | easier to follow locally                                   |
| `screenshot`        | `only-on-failure` | shows exactly what the browser saw                         |
| `video`             | `on-first-retry`  | helps diagnose transient failures                          |
| `maxDiffPixelRatio` | `0.002`           | tolerates sub-pixel rendering differences                  |

`baseURL` is read from `process.env.BASE_URL`, defaulting to the DDEV hostname.
Run against Live by passing the environment variable:

```bash
BASE_URL=https://example.com npm test
```

### Viewport projects

Two viewports are defined by default:

| Project        | Config                                  |
|----------------|-----------------------------------------|
| Desktop Chrome | `Desktop Chrome`, viewport `1440 × 900` |
| Mobile Safari  | `iPhone 13` (devices preset)            |

Reference screenshots are generated and stored per project and OS:
`home-en-Desktop-Chrome-darwin.png`, `home-en-Mobile-Safari-darwin.png`.

---

## Login for access-protected pages

Authenticate once in a global setup routine and reuse the browser state via
`storageState`. Do not re-authenticate before every test.

```typescript
// helpers/global-setup.ts
import {chromium, FullConfig} from '@playwright/test';

async function globalSetup(config: FullConfig) {
    const browser = await chromium.launch();
    const page = await browser.newPage();

    await page.goto(process.env['BASE_URL'] + '/login');
    await page.locator('[data-js="username"]').fill(process.env['TEST_USERNAME'] ?? '');
    await page.locator('[data-js="password"]').fill(process.env['TEST_PASSWORD'] ?? '');
    await page.locator('[data-js="submitLogin"]').click();

    await page.context().storageState({path: 'tests/helpers/auth-state.json'});
    await browser.close();
}

export default globalSetup;
```

Register the setup in `playwright.config.ts`:

```typescript
export default defineConfig({
    globalSetup: './tests/helpers/global-setup.ts',
});
```

Use in protected spec files:

```typescript
test.use({storageState: 'tests/helpers/auth-state.json'});

test('Protected page — content is visible', async ({page}) => {
    await page.goto('/members-area', {waitUntil: 'networkidle'});
    await expectNoError(page);
    await expect(page.locator('h1')).toBeVisible();
});
```

Never hardcode credentials. Always read them from environment variables.
Add `tests/helpers/auth-state.json` to `.gitignore`.

---

## Masking dynamic content

TYPO3 pages often include dynamic elements (news teasers, timestamps, random
items) that change between runs and cause false positives in visual tests. Mask
these elements instead of hiding them:

```typescript
test('Homepage — full page with masked dynamic elements', async ({page}) => {
    await page.goto('/', {waitUntil: 'networkidle'});
    await hideOverlays(page);

    await expect(page).toHaveScreenshot('home.png', {
        fullPage: true,
        mask: [
            page.locator('[data-js="latestNews"]'),
            page.locator('[data-js="currentDate"]'),
        ],
    });
});
```

Masked areas are replaced with a solid colour in the snapshot — the surrounding
layout is still compared. Use `mask` instead of `display: none` so the layout
impact of the element is preserved in the test.
