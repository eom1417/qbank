import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import {
  api,
  createBank,
  heldQuestions,
  importPdf,
  sampleBank,
  signedUp,
  type Bank,
} from './support-api.js';
import { choose, openSession, startSession, submitAnswer } from './support-study.js';
import { t, xEn } from './support-text.js';
import { usePdfFixtures } from './support.js';

// WCAG 2.2 A/AA by axe-core on every main screen (FR-21-009), and nothing wider than the screen.
const fixtures = usePdfFixtures();
// Dozens of full-page audits per test: far longer than one user journey.
test.describe.configure({ timeout: 300_000 });
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** Every appearance in light and dark (Clinic light is what the first test audits). */
const LOOKS = [
  ['clinic', 'dark'],
  ['calm', 'light'],
  ['calm', 'dark'],
  ['warm', 'light'],
  ['warm', 'dark'],
] as const;

/** What is wrong on the page as it stands: rule and element, or a sideways overflow. */
async function problemsOn(page: Page) {
  await page.waitForLoadState('networkidle');
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const found = violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${n.target.join(' ')}`));
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  return overflow > 0 ? [...found, `${overflow}px wider than the screen`] : found;
}

/** Audits each address; every screen's problems are reported together. */
async function audit(page: Page, urls: readonly string[]) {
  const found: Record<string, string[]> = {};
  for (const url of urls) {
    await page.goto(url);
    const problems = await problemsOn(page);
    if (problems.length > 0) found[url] = problems;
  }
  expect(found).toEqual({});
}

const accountSettings = (page: Page, settings: object) =>
  api(page, 'PATCH', '/api/account', settings);

interface World {
  bank: Bank;
  held: string;
  ready: string;
  tutor: string;
  exam: string;
  done: string;
}

/** An account with something on every screen: a bank, held questions, sessions, a round. */
async function world(page: Page, tag: string): Promise<World> {
  await signedUp(page, tag);
  const bank = await sampleBank(page);
  const books = await createBank(page, 'With held questions');
  await importPdf(page, books.id, fixtures().english);
  const [held = ''] = await heldQuestions(page, books.id);
  const session = async (mode: 'tutor' | 'exam', size: number) =>
    startSession(page, [bank.id], mode, size);
  const [tutor, exam, done] = [
    await session('tutor', 2),
    await session('exam', 2),
    await session('tutor', 1),
  ];
  const at = `/api/study/sessions/${done}`;
  await api(page, 'POST', `${at}/items/0/answer`, { chosen: ['A'], seconds: 5 });
  await api(page, 'POST', `${at}/finish`, {});
  const item = await api<{ questionId: string }>(page, 'GET', `${at}/items/0`);
  const round = { name: 'A round', bankIds: [bank.id], weeklySize: 5, monthlySize: 5 };
  await api(page, 'POST', '/api/study/rounds', { ...round, monthlyMinutes: 30 });
  return { bank, held, ready: item.questionId, tutor, exam, done };
}

const SETTINGS = [
  ...['account', 'study', 'appearance', 'language', 'goals', 'ai'],
  ...['accessibility', 'devices', 'data', 'health'],
].map((section) => `/settings?section=${section}`);

const screensOf = (w: World) => [
  ...['/', '/library', `/library/${w.bank.id}`, '/library/questions', '/library/classification'],
  ...[`/questions/${w.ready}`, `/questions/${w.held}/edit`, `/banks/${w.bank.id}/channels`],
  ...[`/banks/${w.bank.id}/topics`, `/banks/${w.bank.id}/export`, '/sharing', '/sharing?tab=links'],
  ...['/imports', '/imports/quality', '/imports/quality?tab=duplicates', '/study'],
  ...['/study/history', '/study/rounds', '/study/invites', `/study/sessions/${w.tutor}`],
  ...[`/exam/sessions/${w.exam}`, `/study/sessions/${w.done}/summary`, '/analytics'],
  ...['/settings', ...SETTINGS, '/settings/providers', '/help', '/terms', '/privacy'],
  ...['/welcome', '/no/such/page'],
];

test('every main screen passes WCAG 2.2 AA checks in Arabic, light theme', async ({ page }) => {
  const w = await world(page, 'a11y');
  await accountSettings(page, { theme: 'light' });
  await audit(page, screensOf(w));
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
});

test('and in English, dark theme', async ({ page }) => {
  const w = await world(page, 'a11y-en');
  await accountSettings(page, { theme: 'dark', locale: 'en' });
  await audit(page, screensOf(w));
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.locator('html')).toHaveAttribute('data-x-theme', 'dark');
  // The answered question says right and wrong in words, not colour alone.
  await page.goto(`/study/sessions/${w.tutor}`);
  await page
    .getByRole('radio', { name: xEn('answer.option', { letter: 'A' }) })
    .check({ force: true });
  await page.getByRole('button', { name: xEn('action.submit') }).click();
  const right = page.getByText(xEn('answer.correct'), { exact: true });
  await expect(right.or(page.getByText(xEn('answer.yoursCorrect'), { exact: true }))).toBeVisible();
  expect(await problemsOn(page)).toEqual([]);
});

test('every appearance passes the same checks, light and dark', async ({ page }) => {
  const w = await world(page, 'a11y-looks');
  const answered = `/study/sessions/${w.tutor}`;
  await openSession(page, 'tutor', w.tutor);
  await choose(page, 'A');
  await submitAnswer(page);
  for (const [skin, theme] of LOOKS) {
    await accountSettings(page, { skin, theme });
    await audit(page, ['/', `/library/${w.bank.id}`, answered, '/analytics', '/settings']);
    await expect(page.locator('html')).toHaveAttribute('data-x-appearance', skin);
    await expect(page.locator('html')).toHaveAttribute('data-x-theme', theme);
  }
});

test('the pages before an account pass them too', async ({ page }) => {
  await audit(page, ['/', '/sign-in', '/sign-up', '/forgot-password', '/help', '/terms']);
  await expect(page.getByRole('main')).toHaveCount(1);
});

test('open drawers, dialogs and menus pass them, and close with Escape back to their button', async ({
  page,
}) => {
  await signedUp(page, 'a11y-drawers');
  await sampleBank(page);
  const openers = [
    ['/sharing', t('xr.share.invite.open')],
    ['/sharing?tab=links', t('xr.share.link.new')],
    ['/study/rounds', t('xrg1.rounds.new')],
    ['/library/classification', t('xr.class.new')],
    ['/help', t('xr.settings.shortcuts')],
  ] as const;
  for (const [url, name] of openers) {
    await page.goto(url);
    const button = page.getByRole('button', { name }).first();
    await button.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    expect([url, await problemsOn(page)]).toEqual([url, []]);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(button).toBeFocused();
  }
});
