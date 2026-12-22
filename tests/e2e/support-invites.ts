import { expect, type Browser, type Page } from '@playwright/test';
import { api, signedUp, type Learner } from './support-api.js';

// Two people: an owner, and a learner in a browser of their own (no cookie shared).

/** A second person, signed up in their own browser; close the context when done. */
export async function otherPerson(browser: Browser, tag: string) {
  const context = await browser.newContext({ locale: 'ar-SA' });
  const page = await context.newPage();
  const learner = await signedUp(page, tag);
  return { context, page, learner };
}

interface Sent {
  id: string;
  code: string;
}

/** The owner invites the learner to banks, who accepts with the code (setup, by the API). */
export async function shareBanks(
  owner: Page,
  other: { page: Page; learner: Learner },
  bankIds: string[],
): Promise<Sent> {
  const body = { email: other.learner.email, bankIds, days: 30, years: [] };
  const sent = await api<Sent>(owner, 'POST', '/api/study/invites', body);
  await api(other.page, 'POST', `/api/study/invites/${sent.id}/accept`, { code: sent.code });
  return sent;
}

/** The server's status for a request made as this person. */
export async function statusOf(page: Page, method: 'GET' | 'POST', path: string, data?: object) {
  const response = await page.request.fetch(path, {
    method,
    headers: { origin: new URL(page.url()).origin },
    ...(data ? { data } : {}),
  });
  expect(response.status()).toBeLessThan(500);
  return response.status();
}
