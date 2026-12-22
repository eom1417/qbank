import { expect, type Page, type Response } from '@playwright/test';
import { api } from './support-api.js';
import { setChecked, t, x } from './support-text.js';

// The study workspace as a learner drives it: start, choose, send, move, finish.

export type Mode = 'tutor' | 'exam';

interface Started {
  id: string;
}

/** A session started on the server as the setup screen starts it (the setup is its own test). */
export async function startSession(page: Page, bankIds: string[], mode: Mode, size: number) {
  const timing = mode === 'exam' ? { timing: { kind: 'none' } } : {};
  const body = { scope: { bankIds }, kind: 'random', size, mode, ...timing };
  return (await api<Started>(page, 'POST', '/api/study/sessions', body)).id;
}

export const sessionPath = (mode: Mode, id: string) =>
  mode === 'exam' ? `/exam/sessions/${id}` : `/study/sessions/${id}`;

/** Opens a session and waits for its first question. */
export async function openSession(page: Page, mode: Mode, id: string) {
  await page.goto(sessionPath(mode, id));
  await expect(page.getByRole('group', { name: x('answer.legend') })).toBeVisible();
}

/** The workspace's place line: "Question n of total". */
export const position = (page: Page, n: number, total: number) =>
  page.getByRole('banner').getByText(x('bar.position', { n, total }));

/** Picks an option by its letter, as a click on the option does. */
export async function choose(page: Page, letter: string) {
  await setChecked(page.getByRole('radio', { name: x('answer.option', { letter }) }));
}

/** The phone project: the bar keeps only the essentials there, and the More menu holds the rest. */
export const onPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 600;

/** Notes or favourite: a button of the bar, or an entry of the More menu on a phone. */
export async function pressTool(page: Page, name: string) {
  if (!onPhone(page)) return page.getByRole('button', { name, exact: true }).click();
  await page.getByRole('button', { name: x('bar.more') }).click();
  await page.getByRole('menuitem', { name }).click();
}

/** What a tool says of its state (favourited), wherever it is kept. */
export async function expectTool(page: Page, name: string) {
  if (!onPhone(page)) return expect(page.getByRole('button', { name, exact: true })).toBeVisible();
  await page.getByRole('button', { name: x('bar.more') }).click();
  await expect(page.getByRole('menuitem', { name })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menuitem', { name })).toHaveCount(0);
}

/** The navigator: docked beside the question, or a sheet a phone opens on demand. */
export async function navigator(page: Page) {
  const name = x('bar.navigator');
  if (!onPhone(page)) return page.getByRole('complementary', { name });
  const sheet = page.getByRole('dialog', { name });
  if (!(await sheet.isVisible())) await page.getByRole('button', { name }).click();
  await expect(sheet).toBeVisible();
  return sheet;
}

/** Where an answer is kept: a session's choice, or a share link's item. */
const CHOICE = /\/items\/\d+(\/choice)?$/;
const kept = (response: Response) => response.request().method() === 'PUT' && response.ok();

/** Exam: picks an option and waits until the server has kept it. */
export async function chooseSaved(page: Page, letter: string) {
  const saved = page.waitForResponse((r) => CHOICE.test(r.url()) && kept(r));
  await choose(page, letter);
  await saved;
}

/** Tutor: sends the chosen answer and waits for the verdict. */
export async function submitAnswer(page: Page) {
  await page.getByRole('button', { name: x('action.submit') }).click();
  await expect(page.getByRole('region', { name: x('expl.title') })).toBeVisible();
}

export async function next(page: Page) {
  await page.getByRole('button', { name: x('action.next'), exact: true }).click();
}

/** Ends the session from the More menu, through the review before finishing. */
export async function submitAll(page: Page, mode: Mode) {
  await page.getByRole('button', { name: x('bar.more') }).click();
  await page.getByRole('menuitem', { name: new RegExp(`^${x('menu.finish')}`) }).click();
  const dialog = page.getByRole('dialog', { name: x('review.title') });
  // An exam asks once more, as it cannot be changed after; a Tutor session ends at once.
  if (mode === 'exam') {
    await dialog.getByRole('button', { name: x('review.submit') }).click();
    await dialog.getByRole('button', { name: x('review.confirmSubmit') }).click();
  } else await dialog.getByRole('button', { name: x('review.finish') }).click();
}

/** Ends the session and waits for its results. */
export async function finish(page: Page, mode: Mode) {
  await submitAll(page, mode);
  await expect(page).toHaveURL(/\/summary$/);
  await expect(page.getByRole('heading', { level: 1, name: t('xr.results.title') })).toBeVisible();
}

/** Every JSON body the session's API sends while `during` runs. */
export async function sessionResponses(page: Page, during: () => Promise<void>) {
  const bodies: unknown[] = [];
  const seen: Promise<void>[] = [];
  const listen = (response: Response) => {
    if (!response.url().includes('/api/study/sessions/')) return;
    seen.push(
      response
        .json()
        .then((json: unknown) => void bodies.push(json))
        .catch(() => undefined),
    );
  };
  page.on('response', listen);
  await during();
  page.off('response', listen);
  await Promise.all(seen);
  return bodies;
}

const SECRET_KEYS = ['solution', 'answers', 'correct', 'explanation', 'outcome'];

/** The keys of a body that would tell the answer: any of SECRET_KEYS holding a value. */
export function answerKeysIn(body: unknown, path = ''): string[] {
  if (Array.isArray(body)) return body.flatMap((item, i) => answerKeysIn(item, `${path}[${i}]`));
  if (body === null || typeof body !== 'object') return [];
  return Object.entries(body).flatMap(([key, value]) => {
    const here = `${path}.${key}`;
    const told = SECRET_KEYS.includes(key) && value !== null && value !== undefined;
    return told ? [here] : answerKeysIn(value, here);
  });
}
