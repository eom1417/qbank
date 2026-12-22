import { expect, test, type Page } from '@playwright/test';
import { createBank, importPdf, signedUp } from './support-api.js';
import { questionsText, setChecked, t } from './support-text.js';
import { dialogOf, pickFromMenu, rowOf, statOf, usePdfFixtures } from './support.js';

// Journeys 3 to 5: a real PDF chosen on the import screen, sent once the rights are confirmed,
// read by the worker while the queue shows where it is, and its report when it ends.

const fixtures = usePdfFixtures();

/** On the import screen: picks files through the file chooser, as a click on "Choose" does. */
async function chooseFiles(page: Page, files: string[]) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: t('xr.imp.drop.choose') }).click();
  await (await chooser).setFiles(files);
}

const rights = (page: Page) =>
  page.getByRole('checkbox', { name: new RegExp(`^${t('xr.imp.rights')}`) });

const queueRow = (page: Page, file: string) => rowOf(page, t('xr.imp.table'), file);

test('import a PDF: rights first, the queue follows the reading, the report counts it (JY-01)', async ({
  page,
}) => {
  await signedUp(page, 'import');
  await createBank(page, 'طب الأطفال');
  await page.goto('/imports');
  await chooseFiles(page, [fixtures().english]);
  const chosen = page.getByRole('list', { name: t('xr.imp.file.chosen') });
  await expect(chosen.getByText('english.pdf')).toBeVisible();
  await expect(page.getByLabel(t('xr.imp.bank'))).toHaveValue(/.+/);
  const start = page.getByRole('button', { name: t('xr.imp.start', { n: 1 }) });
  await expect(start).toBeDisabled();
  await expect(page.getByText(t('xr.imp.start.rights'))).toBeVisible();
  // The same step warns against a patient's identity (FR-20-004, UAT-078).
  await expect(page.getByText(t('xr.imp.rights.patient'))).toBeVisible();
  await setChecked(rights(page));
  await start.click();
  await expect(page.getByText(t('xr.imp.started', { n: 1 }))).toBeVisible();
  // The queue says where the file is while the worker reads it, then what it found.
  const row = queueRow(page, 'english.pdf');
  await expect(row).toBeVisible();
  const counts = t('xr.imp.q.counts', { found: 8, ready: 0, held: 8 });
  await expect(row.getByText(counts)).toBeVisible({ timeout: 60_000 });
  await expect(row.getByText(t('xr.imp.status.partial'))).toBeVisible();

  await row.getByRole('link', { name: 'english.pdf' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'english.pdf' })).toBeVisible();
  const steps = page.getByRole('list', { name: t('xr.imp.job.stages.label') });
  await expect(steps.getByRole('listitem').first()).toBeVisible();
  await expect(page.getByText(counts).first()).toBeVisible();
  // From the report straight to the held questions.
  await page.getByRole('button', { name: t('xr.imp.sum.review', { n: 8 }) }).click();
  await expect(page).toHaveURL('/imports/quality');

  // Home says the ended import left questions to review, never a plain success (FR-22-003).
  await page.goto('/');
  await page.getByRole('link', { name: t('xr.home.held', { n: questionsText(8) }) }).click();
  await expect(page).toHaveURL('/imports/quality');
});

/** The queue's counts for so many questions found, however many of them are ready. */
const countsOf = (found: number) => t('xr.imp.q.counts', { found, ready: '\\d+', held: '\\d+' });

test('a photo of a page goes as it is chosen, is read, and its question is found', async ({
  page,
}, info) => {
  test.setTimeout(90_000);
  await signedUp(page, 'import-photo');
  await createBank(page, 'Photos');
  const photo = info.outputPath('page.png');
  await page.setViewportSize({ width: 1240, height: 900 });
  await page.setContent(`<body style="font:32px/1.7 serif;margin:80px">
    <p>1. Which drug is the first-line treatment of anaphylaxis?</p>
    <p>A. Aspirin</p><p>B. Adrenaline</p><p>C. Morphine</p><p>D. Heparin</p>
    <p>Answer: B</p></body>`);
  await page.screenshot({ path: photo });
  await page.goto('/imports');
  await chooseFiles(page, [photo]);
  await setChecked(rights(page));
  await page.getByRole('button', { name: t('xr.imp.start', { n: 1 }) }).click();
  // The photo's one question is found, whether its key was read or it waits for a look.
  const row = queueRow(page, 'page.pdf');
  await expect(row.getByText(new RegExp(countsOf(1)))).toBeVisible({ timeout: 60_000 });
  await page.goto('/library/questions');
  await page.getByLabel(t('xr.qb.search')).fill('anaphylaxis');
  await expect(
    page
      .getByRole('main')
      .getByText(/anaphylaxis/)
      .first(),
  ).toBeVisible();
});

test('a damaged file is refused with its reason, and nothing is imported', async ({ page }) => {
  await signedUp(page, 'import-bad');
  await createBank(page, 'Medicine');
  await page.goto('/imports');
  await chooseFiles(page, [fixtures().damaged, fixtures().arabic]);
  await page.getByRole('button', { name: t('xr.imp.file.remove', { name: 'arabic.pdf' }) }).click();
  await setChecked(rights(page));
  await page.getByRole('button', { name: t('xr.imp.start', { n: 1 }) }).click();
  await expect(page.getByText(t('error.file_corrupt'))).toBeVisible();
  await expect(page.getByRole('table', { name: t('xr.imp.table') })).toHaveCount(0);
});

test('import into a new bank named on the spot, then find it in the library (JY-01)', async ({
  page,
}) => {
  await signedUp(page, 'import-new');
  await createBank(page, 'Medicine');
  await page.goto('/imports');
  await chooseFiles(page, [fixtures().essays]);
  await page.getByLabel(t('xr.imp.bank')).selectOption({ label: t('xr.g5.dest.new') });
  await page.getByLabel(t('xr.g5.dest.name')).fill('أسئلة مقالية');
  await setChecked(rights(page));
  await page.getByRole('button', { name: t('xr.imp.start', { n: 1 }) }).click();
  const row = queueRow(page, 'essays.pdf');
  await expect(row.getByText(t('xr.imp.status.done'))).toBeVisible({ timeout: 60_000 });
  await page.goto('/library');
  await expect(page.getByRole('link', { name: 'أسئلة مقالية' })).toBeVisible();
});

test('the original is deleted early, the questions stay (FR-04, DEC-28)', async ({ page }) => {
  await signedUp(page, 'import-original');
  const bank = await createBank(page, 'Medicine');
  await importPdf(page, bank.id, fixtures().essays);
  await page.goto(`/library/${bank.id}`);
  const book = rowOf(page, t('xr.lib.books'), 'essays');
  // Kept for seven days at most, and the screen says until when.
  const until = t('xr.books.originalUntil', { date: '' }).trim();
  await expect(book.getByText(until, { exact: false })).toBeVisible();
  await pickFromMenu(page, t('xr.books.menu'), t('xr.books.deleteOriginal'));
  const dialog = dialogOf(page, t('xr.books.deleteTitle'));
  await expect(dialog.getByText(t('xr.books.deleteBody'))).toBeVisible();
  await dialog.getByRole('button', { name: t('xr.books.deleteConfirm') }).click();
  await expect(book.getByText(t('xr.books.originalDeleted'))).toBeVisible();
  await page.goto('/library/questions');
  const count = page.getByRole('main').getByRole('status');
  await expect(count).toHaveText(t('xr.qb.count', { n: 2 }));
});

test('the report shows the pictures kept, and says which are unsure or poor (M5.7)', async ({
  page,
}) => {
  await signedUp(page, 'import-media');
  const bank = await createBank(page, 'Medicine');
  const job = await importPdf(page, bank.id, fixtures().media);
  await page.goto(`/imports/${job.id}`);
  await expect(page.getByText(t('xr.g5.pic.uncertain')).first()).toBeVisible();
  await expect(page.getByText(t('xr.g5.pic.low')).first()).toBeVisible();
  const picture = page.getByRole('main').getByRole('figure').getByRole('img').first();
  await expect(picture).toHaveAccessibleName(/.+/);
  // The picture itself arrives, not only its frame.
  await picture.scrollIntoViewIfNeeded();
  await expect
    .poll(() => picture.evaluate((img) => (img as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);
});

test('a separate answer file makes the questions ready to study (M6.3)', async ({ page }) => {
  await signedUp(page, 'import-key');
  const bank = await createBank(page, 'Medicine');
  await importPdf(page, bank.id, fixtures().english);
  await page.goto('/imports');
  await chooseFiles(page, [fixtures().answersOnly]);
  await page.getByRole('radio', { name: t('xr.imp.kind.answers') }).click();
  const start = page.getByRole('button', { name: t('xr.imp.start', { n: 1 }) });
  await setChecked(rights(page));
  await expect(start).toBeDisabled();
  await page.getByLabel(t('xr.g5.answers'), { exact: true }).selectOption({ label: 'english.pdf' });
  await start.click();
  const row = queueRow(page, 'answers-only.pdf');
  await expect(row.getByRole('link', { name: 'answers-only.pdf' })).toBeVisible();
  // Of the eight questions, the answer file settles six.
  await expect(async () => {
    await page.goto(`/library/${bank.id}`);
    await expect(
      page.getByRole('tab', { name: new RegExp(`^${t('xr.lib.questions')}\\s*6$`) }),
    ).toBeVisible({
      timeout: 1000,
    });
  }).toPass({ timeout: 60_000 });
});

test('a scanned book is read by OCR, and every question says it needs a look (JY-01)', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await signedUp(page, 'scan');
  const bank = await createBank(page, 'Medicine');
  const job = await importPdf(page, bank.id, fixtures().scanned);
  await page.goto(`/imports/${job.id}`);
  await expect(statOf(page, t('xr.imp.sum.found'))).not.toHaveText('0');
  await page.goto('/imports/quality');
  const held = page.getByRole('table', { name: t('xr.imp.held.table') });
  await expect(held.getByText(t('xr.imp.reason.fidelity')).first()).toBeVisible();
});
