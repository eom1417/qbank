import { expect, test, type Page } from '@playwright/test';
import { createBank, sampleBank, signedUp } from './support-api.js';
import { setChecked, t } from './support-text.js';
import { dialogOf, pickFromMenu, rowOf } from './support.js';

// Journey 2: the library: a bank made, sorted, renamed, archived and brought back, its own
// chapters and topics, its export, and its deletion once the owner has seen what goes
// (UI-04, UI-26, UI-27, FR-03-007, JY-16).

const bankLinks = (page: Page) =>
  page.getByRole('table', { name: t('xr.lib.banks') }).getByRole('link');

test('a first bank is created from the empty library and opened (JY-02)', async ({ page }) => {
  await signedUp(page, 'library');
  await page.goto('/library');
  await expect(page.getByText(t('xr.lib.empty'), { exact: true })).toBeVisible();
  await page.getByRole('button', { name: t('xr.lib.newBank') }).click();
  const dialog = dialogOf(page, t('xr.lib.newBank'));
  const create = dialog.getByRole('button', { name: t('xr.lib.createBank') });
  await expect(create).toBeDisabled();
  await dialog.getByLabel(t('xr.lib.name')).fill('بنك القلب');
  await create.click();
  await page.getByRole('link', { name: 'بنك القلب' }).click();
  await expect(page).toHaveURL(/\/library\/[\w-]+$/);
  await expect(page.getByRole('heading', { level: 1, name: 'بنك القلب' })).toBeVisible();
  // Nothing to study yet: the server would refuse an empty session.
  await expect(page.getByRole('button', { name: t('xr.bank.study') })).toBeDisabled();
});

test('sorts the library by name and by size, and finds questions by their words (FR-03-007)', async ({
  page,
}) => {
  await signedUp(page, 'sort');
  await sampleBank(page, 'Beta');
  await createBank(page, 'Alpha');
  await page.goto('/library');
  await expect(bankLinks(page)).toHaveText(['Alpha', 'Beta']);
  await page.getByRole('radio', { name: t('xr.lib.sort.size') }).click();
  await expect(bankLinks(page)).toHaveText(['Beta', 'Alpha']);

  await page.goto('/library/questions');
  const count = page.getByRole('main').getByRole('status');
  await expect(count).toHaveText(t('xr.qb.count', { n: 10 }));
  await page.getByLabel(t('xr.qb.search')).fill('no question says these words');
  await expect(page.getByText(t('xr.qb.none'), { exact: true })).toBeVisible();
  await page.getByLabel(t('xr.qb.search')).fill('');
  await expect(count).toHaveText(t('xr.qb.count', { n: 10 }));
  await page.getByLabel(t('xr.lib.bank'), { exact: true }).selectOption({ label: 'Alpha' });
  await expect(count).toHaveText(t('xr.qb.count', { n: 0 }));
});

test('a bank is renamed, archived, found among the archived, and restored', async ({ page }) => {
  await signedUp(page, 'banks');
  const bank = await createBank(page, 'Cardiology');
  await page.goto(`/library/${bank.id}`);
  await pickFromMenu(page, t('xr.bank.more'), t('xr.bank.rename'));
  const rename = dialogOf(page, t('xr.bank.renameTitle'));
  await rename.getByRole('textbox').fill('Cardiology II');
  await rename.getByRole('button', { name: t('xr.bank.renameConfirm') }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Cardiology II' })).toBeVisible();

  const archived = page.waitForResponse((r) => r.url().endsWith('/archive') && r.ok());
  await pickFromMenu(page, t('xr.bank.more'), t('xr.bank.archive'));
  await archived;
  await page.goto('/library');
  await expect(page.getByText(t('xr.lib.empty'), { exact: true })).toBeVisible();
  await setChecked(page.getByRole('switch', { name: t('xr.lib.showArchived') }));
  await expect(rowOf(page, t('xr.lib.banks'), 'Cardiology II')).toContainText(t('xr.lib.archived'));
  await page.getByRole('link', { name: 'Cardiology II' }).click();
  const restored = page.waitForResponse((r) => r.url().endsWith('/restore') && r.ok());
  await pickFromMenu(page, t('xr.bank.more'), t('xr.bank.restore'));
  await restored;
  await page.goto('/library');
  await expect(bankLinks(page)).toHaveText(['Cardiology II']);
});

/** Fills the open one-name dialog and confirms it. */
async function nameIt(page: Page, title: string, name: string, confirm: string) {
  const dialog = dialogOf(page, title);
  await dialog.getByRole('textbox').fill(name);
  await dialog.getByRole('button', { name: confirm, exact: true }).click();
}

test('chapters and topics of a bank: added, renamed, and deleted once confirmed', async ({
  page,
}) => {
  await signedUp(page, 'taxonomy');
  const bank = await createBank(page, 'Medicine');
  await page.goto(`/library/${bank.id}`);
  await page.getByRole('tab', { name: t('xr.lib.classification') }).click();
  await expect(page.getByText(t('xr.g5.tax.empty'))).toBeVisible();
  await page.getByRole('button', { name: t('xr.g5.tax.addChapter') }).click();
  await nameIt(page, t('xr.g5.tax.addChapter'), 'Endocrine', t('xr.g5.tax.add'));
  const more = (name: string) => t('xr.g5.tax.more', { name });
  await pickFromMenu(page, more('Endocrine'), t('xr.g5.tax.addTopic'));
  const adding = t('xr.g5.tax.addTopicTo', { chapter: 'Endocrine' });
  await nameIt(page, adding, 'Thyroid', t('xr.g5.tax.add'));
  await expect(page.getByText('Endocrine › Thyroid')).toBeVisible();
  await pickFromMenu(page, more('Endocrine'), t('xr.g5.tax.rename'));
  await nameIt(page, t('xr.g5.tax.rename'), 'Endocrinology', t('xr.g5.tax.save'));
  await expect(page.getByText('Endocrinology › Thyroid')).toBeVisible();

  await pickFromMenu(page, more('Endocrinology'), t('xr.g5.tax.delete'));
  const dialog = dialogOf(page, t('xr.g5.tax.deleteTitle', { name: 'Endocrinology' }));
  await expect(dialog.getByText(t('xr.g5.tax.deleteChapter'))).toBeVisible();
  await dialog.getByRole('button', { name: t('xr.g5.tax.delete'), exact: true }).click();
  await expect(page.getByText(t('xr.g5.tax.empty'))).toBeVisible();
});

test('a bank is exported, then deleted after its owner sees what goes (UI-26, UI-27, JY-16)', async ({
  page,
}) => {
  await signedUp(page, 'portable');
  const bank = await sampleBank(page);
  await page.goto(`/library/${bank.id}`);
  await pickFromMenu(page, t('xr.bank.more'), t('xr.bank.export'));
  await expect(page.getByRole('heading', { level: 1, name: t('export.title') })).toBeVisible();
  const holds = page.getByLabel(t('xr.export.holds'), { exact: true });
  await expect(holds).toContainText('10');
  await expect(page.getByText(t('export.notIncluded'))).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: t('export.download') }).click();
  expect((await download).suggestedFilename()).toMatch(/\.zip$/);

  await page.getByRole('button', { name: t('xr.export.back') }).click();
  await pickFromMenu(page, t('xr.bank.more'), t('xr.bank.delete'));
  const dialog = dialogOf(page, t('xr.bank.deleteTitle', { name: 'Medicine' }));
  await expect(dialog.getByText('10', { exact: false })).toBeVisible();
  await dialog.getByRole('button', { name: t('xr.bank.deleteConfirm') }).click();
  await expect(page).toHaveURL('/library');
  await expect(page.getByText(t('xr.lib.empty'), { exact: true })).toBeVisible();
});

test("someone else's bank is never shown (FR-02, SEC-01)", async ({
  page,
  browser,
}) => {
  await signedUp(page, 'owner');
  const bank = await createBank(page, 'خاص جداً');
  const context = await browser.newContext({ locale: 'ar-SA' });
  const stranger = await context.newPage();
  await signedUp(stranger, 'stranger');
  await stranger.goto(`/library/${bank.id}`);
  await expect(stranger.getByText(t('error.not_found'))).toBeVisible();
  await expect(stranger.getByText('خاص جداً')).toHaveCount(0);
  await context.close();
});
