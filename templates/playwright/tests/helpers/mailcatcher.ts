// Shared file from developer-guidelines/templates/playwright — change it there,
// not in the project, and copy it back into every project that uses it.
//
// Optional: only for projects with oliverthiele/ot-mailcatcher installed.
// Projects using another catcher write their own equivalent of
// checkMailCapture() — the rule in playwright.md is the order, not the tool.

import { APIRequestContext } from '@playwright/test';

const TOKEN_HEADER = 'X-Mailcatcher-Token';
const API_PREFIX = '/_mailcatcher/api';

export interface MailcatcherStatus {
  status: 'active' | 'notTakingEffect' | 'locked' | 'strayTransport' | 'inactive';
  mailIsBeingSent: boolean;
  enabled: boolean;
  allowed: boolean;
  wired: boolean;
  enabledSince: string | null;
}

export interface CapturedMailSummary {
  identifier: string;
  subject: string;
  from: string;
  to: string[];
  cc: string[];
  bcc: string[];
  replyTo: string[];
  date: string | null;
  checks: { identifier: string; severity: 'error' | 'warning' | 'hint' }[];
}

export interface CaptureCheck {
  captured: boolean;
  reason: string;
}

function headers(): Record<string, string> {
  return { [TOKEN_HEADER]: process.env['MAILCATCHER_API_TOKEN'] ?? '' };
}

/**
 * Asks the application whether outgoing mail is being captured.
 *
 * Call this BEFORE a test submits anything that sends mail, and skip the test
 * when `captured` is false:
 *
 *   test.beforeEach(async ({ request }) => {
 *     const check = await checkMailCapture(request);
 *     test.skip(!check.captured, check.reason);
 *   });
 *
 * The status route answers 200 whether the catcher is on or off, so a
 * successful response alone proves nothing — `mailIsBeingSent` decides.
 */
export async function checkMailCapture(request: APIRequestContext): Promise<CaptureCheck> {
  if ((process.env['MAILCATCHER_API_TOKEN'] ?? '') === '') {
    return { captured: false, reason: 'MAILCATCHER_API_TOKEN is not set — refusing to send' };
  }

  const response = await request.get(`${API_PREFIX}/status`, { headers: headers() });

  // 404: no token configured on the server, or a different one.
  if (!response.ok()) {
    return {
      captured: false,
      reason: `Mailcatcher status answered ${response.status()} — refusing to send`,
    };
  }

  const status = (await response.json()) as MailcatcherStatus;
  if (status.mailIsBeingSent) {
    return { captured: false, reason: `Mailcatcher status "${status.status}" — mail would be sent` };
  }

  return { captured: true, reason: '' };
}

/**
 * Lists captured mails, optionally filtered by any recipient (To, Cc, Bcc)
 * and by a subject substring. Only available while the catcher is active.
 */
export async function findCapturedMails(
  request: APIRequestContext,
  filter: { to?: string; subject?: string } = {},
): Promise<CapturedMailSummary[]> {
  const params: Record<string, string> = {};
  if (filter.to) params['to'] = filter.to;
  if (filter.subject) params['subject'] = filter.subject;

  const response = await request.get(`${API_PREFIX}/messages`, { headers: headers(), params });
  if (!response.ok()) {
    throw new Error(`Mailcatcher messages answered ${response.status()}`);
  }

  return ((await response.json()) as { messages: CapturedMailSummary[] }).messages;
}

/**
 * Removes the mails a test produced. Deletes them one by one, never all at
 * once: deleting everything is refused in a Production context, and on a
 * shared system other mails may still be waiting for review.
 */
export async function deleteCapturedMails(
  request: APIRequestContext,
  mails: CapturedMailSummary[],
): Promise<void> {
  for (const mail of mails) {
    await request.delete(`${API_PREFIX}/messages/${encodeURIComponent(mail.identifier)}`, {
      headers: headers(),
    });
  }
}

/**
 * A unique recipient address per test run, so that the filter finds exactly
 * the mails this test triggered — also on a system where others test too.
 * The domain is reserved (RFC 2606) and never delivers.
 */
export function uniqueTestAddress(label: string): string {
  return `playwright-${label}-${Date.now()}@example.org`;
}
