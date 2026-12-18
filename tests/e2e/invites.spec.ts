import { expect, test } from '@playwright/test';
import { AR, newLearner, signUp } from './support.js';

// M43 + M49: an owner invites a person to study a bank, read only; the server shows the owner a
// one-time code once, and the invited person needs it to accept. Two separate accounts.

test('an invitation is accepted only with the code the owner hands over (M49)', async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  await signUp(page, newLearner('owner'), AR);
  await page.getByLabel('اسم البنك').fill('Shared');
  await page.getByRole('button', { name: 'إنشاء البنك' }).click();
  const learner = newLearner('invitee');
  await page.goto('/study/invites');
  await page.getByLabel('بريده').fill(learner.email);
  await page.getByLabel('Shared').check();
  await page.getByRole('button', { name: 'أرسل الدعوة' }).click();
  const code = (await page.locator('code').innerText()).trim();
  expect(code.length).toBeGreaterThanOrEqual(12);

  const other = await browser.newContext();
  const invitee = await other.newPage();
  await signUp(invitee, learner, AR);
  await invitee.goto('/study/invites');
  await invitee.getByLabel('رمز الدعوة').fill('not-the-code');
  await invitee.getByRole('button', { name: 'اقبل' }).click();
  await expect(invitee.getByText('هذا الرمز لا يطابق الدعوة')).toBeVisible();
  await invitee.getByLabel('رمز الدعوة').fill(code);
  await invitee.getByRole('button', { name: 'اقبل' }).click();
  await expect(invitee.getByText('سارية')).toBeVisible();
  await page.reload();
  await expect(page.getByText('سارية')).toBeVisible();
  await expect(page.locator('code')).toHaveCount(0);
  await other.close();
});
