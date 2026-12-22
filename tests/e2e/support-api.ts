import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { expect, type APIRequestContext, type Page } from '@playwright/test';

// The real API, called with the signed-in browser's own cookies (the same server the screens
// use): setup that a journey only needs to exist, never a mock of our server.

export const WEB_URL = 'http://127.0.0.1:5180';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
type Caller = Page | APIRequestContext;

const requestOf = (who: Caller) => ('request' in who ? who.request : who);

type Multipart = Record<string, string | { name: string; mimeType: string; buffer: Buffer }>;

/** A JSON body, or a form with a file (`{ multipart: … }`) as the import screen sends it. */
function bodyOf(data: unknown) {
  if (data === undefined) return {};
  if (typeof data === 'object' && data !== null && 'multipart' in data)
    return { multipart: (data as { multipart: Multipart }).multipart };
  return { data };
}

/** One API call as the browser makes it (same origin), failing the test on an error status. */
export async function api<T = Record<string, unknown>>(
  who: Caller,
  method: Method,
  path: string,
  data?: unknown,
): Promise<T> {
  const response = await requestOf(who).fetch(`${WEB_URL}${path}`, {
    method,
    headers: { origin: WEB_URL },
    ...bodyOf(data),
  });
  const body = response.status() === 204 ? null : await response.json().catch(() => null);
  expect(response.ok(), `${method} ${path}: ${JSON.stringify(body)}`).toBe(true);
  return body as T;
}

/** A unique learner per test run, so tests never depend on database cleanup. */
export function newLearner(tag: string) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return {
    name: `Learner ${tag}`,
    email: `${tag}-${id}@example.test`,
    password: 'e2e password long',
  };
}

export type Learner = ReturnType<typeof newLearner>;

/** A new account, signed in in this browser (sign-up through the UI is its own journey). */
export async function signedUp(page: Page, tag: string, locale: 'ar' | 'en' = 'ar') {
  const learner = newLearner(tag);
  await api(page, 'POST', '/api/auth/sign-up', {
    email: learner.email,
    password: learner.password,
    displayName: learner.name,
    locale,
    acceptTerms: true,
  });
  return learner;
}

export interface Bank {
  id: string;
  name: string;
}

export const createBank = (page: Page, name: string) =>
  api<Bank>(page, 'POST', '/api/banks', { name });

interface Job {
  id: string;
  stage: string;
}

const ENDED = ['completed', 'needs_review', 'partial_failure', 'failed', 'cancelled'];

/** Waits until the import has ended (the worker reads it in the background). */
async function importEnded(page: Page, jobId: string): Promise<Job> {
  let job: Job = { id: jobId, stage: 'queued' };
  await expect
    .poll(
      async () => {
        job = await api<Job>(page, 'GET', `/api/imports/${jobId}`);
        return ENDED.includes(job.stage);
      },
      { timeout: 90_000, intervals: [500] },
    )
    .toBe(true);
  return job;
}

/** A bank holding the ten ready questions of the sample bank (no file, no AI). */
export async function sampleBank(page: Page, name = 'Medicine'): Promise<Bank> {
  const bank = await createBank(page, name);
  const job = await api<Job>(page, 'POST', `/api/banks/${bank.id}/imports/sample`, {});
  await importEnded(page, job.id);
  return bank;
}

/** A PDF imported into the bank with no AI, as the import screen sends it; waits for its end. */
export async function importPdf(page: Page, bankId: string, file: string) {
  const job = await api<Job>(page, 'POST', `/api/banks/${bankId}/imports`, {
    multipart: {
      rightsConfirmed: 'true',
      language: 'auto',
      file: { name: basename(file), mimeType: 'application/pdf', buffer: readFileSync(file) },
    },
  });
  return importEnded(page, job.id);
}

/** A new bank with one PDF imported into it. */
export async function importedBank(page: Page, name: string, file: string) {
  const bank = await createBank(page, name);
  await importPdf(page, bank.id, file);
  return bank;
}

interface ReviewItem {
  id: string;
}

/** The questions of the bank still held for review, in queue order. */
export async function heldQuestions(page: Page, bankId: string): Promise<string[]> {
  const queue = await api<{ items: ReviewItem[] }>(page, 'GET', `/api/banks/${bankId}/review`);
  return queue.items.map((item) => item.id);
}

interface Question {
  id: string;
  version: number;
  stem: string;
  status: string;
  options: { letter: string; text: string }[];
  answers: string[];
}

export const question = (page: Page, id: string) =>
  api<Question>(page, 'GET', `/api/questions/${id}`);

/** The owner settles one held question: its first option is the answer, then approved. */
export async function approveWithFirstAnswer(page: Page, id: string) {
  const current = await question(page, id);
  const letter = current.options[0]?.letter ?? 'A';
  const edited = await api<Question>(page, 'PATCH', `/api/questions/${id}`, {
    expectedVersion: current.version,
    answers: [letter],
  });
  if (edited.status !== 'eligible') await api(page, 'POST', `/api/questions/${id}/approve`, {});
}
