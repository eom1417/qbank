import { expect, test, type Page } from '@playwright/test';
import { createBank, signedUp } from './support-api.js';
import { setChecked, t } from './support-text.js';
import { usePdfFixtures } from './support.js';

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

const queueRow = (page: Page, file: string) =>
  page.getByRole('table', { name: t('xr.imp.table') }).getByRole('row').filter({ hasText: file });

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
  const steps = page.getByRole('list', { name: t('xr.job.steps') });
  await expect(steps.getByRole('listitem').first()).toBeVisible();
  await expect(page.getByText(counts).first()).toBeVisible();
  // From the report straight to the held questions.
  await page.getByRole('button', { name: new RegExp(t('xr.job.reviewHeld', { n: 8 }).replace(/[()]/g, '.')) }).click();
  await expect(page).toHaveURL('/imports/quality');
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
