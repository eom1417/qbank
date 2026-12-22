import { expect, test, type Page } from '@playwright/test';
import {
  api,
  createBank,
  heldQuestions,
  importPdf,
  question,
  sampleBank,
  signedUp,
} from './support-api.js';
import { choose, finish, openSession, startSession, submitAnswer } from './support-study.js';
import { setChecked, t, x } from './support-text.js';
import { dialogOf, rowOf, statOf, usePdfFixtures } from './support.js';

// Journeys 6 and 7: what the import held is reviewed in the quality center and the editor; a
// correction is a new version, and a finished attempt keeps the result it was given
// (UI-10, UI-11, UI-12, JY-04, JY-06, FR-07).

const fixtures = usePdfFixtures();

/** A bank with the English fixture imported: eight questions, all held but the free-text one. */
async function heldBank(page: Page, tag: string) {
  await signedUp(page, tag);
  const bank = await createBank(page, 'Medicine');
  await importPdf(page, bank.id, fixtures().english);
  return bank;
}

const heldTab = (page: Page, n: number) =>
  page.getByRole('tab', { name: new RegExp(`^${t('xr.imp.held')}\\s*${n}$`) });

/** Saves the open editor and waits for the line that says which version it became. */
async function saveVersion(page: Page, version: number) {
  await page.getByRole('button', { name: t('xr.imp.ed.save') }).click();
  await expect(page.getByText(t('xr.imp.ed.saved', { v: version }))).toBeVisible();
}

test('a held question is opened from the queue, given its answer, and becomes ready (UI-10, UI-11)', async ({
  page,
}) => {
  const bank = await heldBank(page, 'review');
  const held = await heldQuestions(page, bank.id);
  await page.goto('/imports/quality');
  await expect(heldTab(page, held.length)).toBeVisible();
  const table = page.getByRole('table', { name: t('xr.imp.held.table') });
  await expect(table.getByText(t('xr.imp.reason.missing-answer')).first()).toBeVisible();
  await table.getByRole('link').first().click();
  await expect(page.getByText(t('xr.imp.reason.missing-answer.fix'))).toBeVisible();
  const save = page.getByRole('button', { name: t('xr.imp.ed.save') });
  await expect(save).toBeDisabled();
  await page.getByLabel(t('xr.imp.ed.key'), { exact: true }).selectOption('A');
  // Whatever else held it, the owner says they looked at the page.
  const checks = page.getByRole('checkbox', { name: t('xr.imp.checked') });
  while ((await checks.count()) > 0) await setChecked(checks.first());
  await expect(page.getByText(t('xr.imp.ed.clear'))).toBeVisible();
  await save.click();
  await expect(page.getByText(t('xr.imp.ed.ready'), { exact: false })).toBeVisible();
  await page.goto('/imports/quality');
  await expect(heldTab(page, held.length - 1)).toBeVisible();
});

test('every field of a question is edited and kept, and an earlier version comes back (UI-11)', async ({
  page,
}) => {
  const bank = await heldBank(page, 'editor');
  const [id = ''] = await heldQuestions(page, bank.id);
  const before = await question(page, id);
  await page.goto(`/questions/${id}/edit`);
  const stem = page.getByLabel(t('xr.imp.ed.stem'), { exact: true });
  await stem.fill('An edited stem?');
  await page.getByRole('button', { name: t('xr.imp.ed.option.add') }).click();
  const added = String.fromCharCode(65 + before.options.length);
  const option = page.getByLabel(t('xr.imp.ed.option', { l: added }), { exact: true });
  await option.fill('An added option');
  const explanation = page.getByLabel(t('xr.imp.ed.explanation'), { exact: true });
  await explanation.fill('Because of the book.');
  const difficulty = page.getByLabel(t('xr.g5.diff'), { exact: true });
  await difficulty.selectOption('4');
  await page.getByLabel(t('xr.g3.examYear'), { exact: true }).fill('2021');
  await saveVersion(page, before.version + 1);
  await page.reload();
  await expect(stem).toHaveValue('An edited stem?');
  await expect(option).toHaveValue('An added option');
  await expect(explanation).toHaveValue('Because of the book.');
  await expect(difficulty).toHaveValue('4');
  await expect(page.getByLabel(t('xr.g3.examYear'), { exact: true })).toHaveValue('2021');

  // What changed is shown word by word, and the imported text can be brought back.
  const changes = page.getByLabel(t('xr.g5.hist.changes', { v: before.version + 1 }));
  await expect(changes).toContainText('An added option');
  await page
    .getByRole('button', { name: t('xr.g5.hist.restore') })
    .last()
    .click();
  await expect(page.getByText(t('xr.g5.hist.restored', { v: 1 }))).toBeVisible();
  await expect(stem).toHaveValue(before.stem);
});

test('a corrected key is a new version; the finished attempt keeps its result (FR-07-010)', async ({
  page,
}) => {
  await signedUp(page, 'correct');
  const bank = await sampleBank(page);
  const session = await startSession(page, [bank.id], 'tutor', 1);
  await openSession(page, 'tutor', session);
  await choose(page, 'A');
  await submitAnswer(page);
  await finish(page, 'tutor');
  const score = statOf(page, t('xr.results.score'));
  const given = await score.innerText();
  const key = page.getByRole('table', { name: t('xr.results.every.caption') }).getByRole('cell');
  const cells = await key.allInnerTexts();

  const items = await page.request.get(`/api/study/sessions/${session}/items/0`);
  const { questionId } = (await items.json()) as { questionId: string };
  const old = await question(page, questionId);
  const other = old.answers[0] === 'A' ? 'B' : 'A';
  await page.goto(`/questions/${questionId}`);
  await expect(page.getByText(t('xr.q.version1'))).toBeVisible();
  await page.getByRole('button', { name: t('xr.q.edit') }).click();
  await page.getByLabel(t('xr.imp.ed.key'), { exact: true }).selectOption(other);
  // The owner is told first that the key was used, and that given results stay.
  const impact = t('xr.g5.impact', { attempts: 1, sessions: 1, wouldChange: 1 });
  await expect(page.getByText(impact)).toBeVisible();
  await saveVersion(page, 2);
  expect((await question(page, questionId)).answers).toEqual([other]);

  await page.goto(`/study/sessions/${session}/summary`);
  await expect(score).toHaveText(given);
  await expect(key).toHaveText(cells);
});

test('hidden from study, brought back, deferred and excluded from the queue (UI-10)', async ({
  page,
}) => {
  const bank = await heldBank(page, 'review-hide');
  const held = await heldQuestions(page, bank.id);
  await page.goto(`/questions/${held[0]}/edit`);
  await page.getByRole('button', { name: t('xr.g5.status.exclude') }).click();
  await expect(page.getByText(t('xr.g5.status.done.exclude'))).toBeVisible();
  await expect(page.getByText(t('xr.g5.status.excluded'), { exact: true })).toBeVisible();
  await page.getByRole('button', { name: t('xr.g5.status.restore') }).click();
  await expect(page.getByText(t('xr.g5.status.done.restore'))).toBeVisible();

  await page.goto('/imports/quality');
  const table = page.getByRole('table', { name: t('xr.imp.held.table') });
  const bulk = page.getByRole('region', { name: t('xr.imp.held.selected') });
  await setChecked(table.getByRole('checkbox').first());
  await expect(bulk).toContainText(t('xr.imp.held.count', { n: 1 }));
  await bulk.getByRole('button', { name: t('xr.imp.held.defer') }).click();
  await expect(page.getByText(t('xr.imp.held.deferred', { n: 1 }))).toBeVisible();
  await expect(heldTab(page, held.length - 1)).toBeVisible();
  await setChecked(table.getByRole('checkbox').first());
  await bulk.getByRole('button', { name: t('xr.imp.held.exclude') }).click();
  await expect(page.getByText(t('xr.imp.held.excluded', { n: 1 }))).toBeVisible();
  await expect(heldTab(page, held.length - 2)).toBeVisible();
});

test('the safe ones among the picked are approved, the rest kept; a deferred one comes back (UI-10, FR-09-006)', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await signedUp(page, 'review-safe');
  const bank = await createBank(page, 'Medicine');
  // Read by OCR: every question is held for a look at its page, and has no answer yet.
  await importPdf(page, bank.id, fixtures().scanned);
  const [settled = ''] = await heldQuestions(page, bank.id);
  const { version } = await question(page, settled);
  const answered = { expectedVersion: version, answers: ['A'] };
  await api(page, 'PATCH', `/api/questions/${settled}`, answered);
  const held = await heldQuestions(page, bank.id);
  expect(held).toContain(settled);

  await page.goto('/imports/quality');
  await expect(heldTab(page, held.length)).toBeVisible();
  const table = page.getByRole('table', { name: t('xr.imp.held.table') });
  const bulk = page.getByRole('region', { name: t('xr.imp.held.selected') });
  // Only the answered one is safe: the other lacks its answer, and stays.
  const row = (id: string) =>
    table.getByRole('row').filter({ has: page.locator(`a[href*="${id}"]`) });
  const kept = held.find((id) => id !== settled) ?? '';
  for (const id of [settled, kept]) await setChecked(row(id).getByRole('checkbox'));
  await bulk.getByRole('button', { name: t('xr.imp.held.approve') }).click();
  await expect(page.getByText(t('xr.imp.held.approved', { n: 1, kept: 1 }))).toBeVisible();
  await expect(heldTab(page, held.length - 1)).toBeVisible();
  await expect(row(settled)).toHaveCount(0);
  expect((await question(page, settled)).status).toBe('eligible');
  expect((await question(page, kept)).status).toBe('needs_review');

  await setChecked(row(kept).getByRole('checkbox'));
  await bulk.getByRole('button', { name: t('xr.imp.held.defer') }).click();
  await expect(row(kept)).toHaveCount(0);
  await setChecked(page.getByRole('checkbox', { name: t('xr.imp.held.showDeferred', { n: 1 }) }));
  await expect(row(kept)).toBeVisible();
});

test('a problem reported while studying reaches the editor, and is settled there (UAT-036)', async ({
  page,
}) => {
  await signedUp(page, 'report');
  const bank = await sampleBank(page);
  const session = await startSession(page, [bank.id], 'tutor', 1);
  await openSession(page, 'tutor', session);
  await page.getByRole('button', { name: x('bar.more') }).click();
  await page.getByRole('menuitem', { name: x('menu.report') }).click();
  const dialog = dialogOf(page, x('report.title'));
  await dialog.getByRole('radio', { name: x('report.key') }).check();
  await dialog.getByLabel(x('report.detail')).fill('The key should be C');
  await dialog.getByRole('button', { name: x('report.send') }).click();
  await expect(page.getByText(x('report.sent'))).toBeVisible();

  const item = await page.request.get(`/api/study/sessions/${session}/items/0`);
  const { questionId } = (await item.json()) as { questionId: string };
  await page.goto(`/questions/${questionId}/edit`);
  await expect(page.getByText('The key should be C')).toBeVisible();
  await expect(page.getByText(t('xr.g5.rep.wrong_key'), { exact: true })).toBeVisible();
  await page.getByRole('button', { name: t('xr.g5.rep.resolve') }).click();
  await expect(page.getByText(t('xr.g5.rep.handled'), { exact: true })).toBeVisible();
});

test('the same book twice: the pair is compared, and keeping both settles it (UI-12, JY-06)', async ({
  page,
}) => {
  const bank = await heldBank(page, 'duplicates');
  await importPdf(page, bank.id, fixtures().english);
  await page.goto('/imports/quality?tab=duplicates');
  const keep = page.getByRole('button', { name: t('xr.imp.dup.keep') });
  await expect(keep.first()).toBeVisible();
  await expect(
    page.getByRole('heading', { name: /english\.pdf.*english\.pdf/ }).first(),
  ).toBeVisible();
  const pairs = await keep.count();
  await keep.first().click();
  await expect(keep).toHaveCount(pairs - 1);
});

test('a question is copied to another bank, and the original stays (FR-03)', async ({ page }) => {
  await signedUp(page, 'transfer');
  await sampleBank(page);
  const other = await createBank(page, 'Second bank');
  await page.goto('/library/questions');
  await rowOf(page, t('xr.qb.title'), t('xr.qb.ready')).first().getByRole('link').click();
  await page.getByRole('button', { name: t('xr.q.edit') }).click();
  await page.getByLabel(t('xr.g5.move.target'), { exact: true }).selectOption(other.id);
  await page.getByRole('button', { name: t('xr.g5.move.copy'), exact: true }).click();
  await expect(page.getByText(t('xr.g5.move.done.copy', { n: 0 }))).toBeVisible();
  await page.goto('/library/questions');
  const count = page.getByRole('main').getByRole('status');
  await expect(count).toHaveText(t('xr.qb.count', { n: 11 }));
});
