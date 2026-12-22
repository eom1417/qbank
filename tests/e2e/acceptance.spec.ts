import { expect, test } from '@playwright/test';
import { signedUp } from './support-api.js';
import { t } from './support-text.js';
import { dialogOf } from './support.js';

// UAT-001, the owner's first acceptance case: an empty library, then its first bank. It runs
// first of all: with no way to make a bank, nothing after it means anything. The e2e guard's
// proof (.genesis/proofs/e2e) breaks exactly this step and expects this file to say so.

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
