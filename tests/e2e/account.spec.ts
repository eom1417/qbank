import { expect, test, type Page } from '@playwright/test';
import { newLearner } from './support-api.js';
import { t } from './support-text.js';
import { accountMenu, signInInUi, signUpInUi } from './support.js';

// Journey 1: an account is created and signed in to through the screens; the first-run welcome
// makes the first bank and fills it with the sample book (M28.1), no file and no AI.

async function resetLinkFor(page: Page, email: string): Promise<string> {
  const outbox = await (await page.request.get('/api/dev/outbox')).json();
  const mail = outbox.messages.find((message: { to: string }) => message.to === email);
  return /(\/reset-password#token=[\w-]+)/.exec(mail.text)?.[1] ?? '';
}

test('sign-up, the welcome makes a first bank with the sample book, sign-out and sign-in (M28.1)', async ({
  page,
}) => {
  const learner = newLearner('signup');
  await signUpInUi(page, learner);
  await expect(page.getByText(t('xr.welcome.step', { n: 1 }))).toBeVisible();
  await page.getByLabel(t('xr.welcome.bankName')).fill('بنك القلب');
  await page.getByRole('button', { name: t('xr.welcome.continue') }).click();
  await expect(page.getByText(t('xr.welcome.step', { n: 2 }))).toBeVisible();
  await page.getByRole('button', { name: t('xr.welcome.sample') }).click();
  await expect(page.getByText(t('xr.welcome.step', { n: 3 }))).toBeVisible();
  await page.getByRole('button', { name: t('xr.welcome.home') }).click();
  await expect(page).toHaveURL('/');
  await page.getByRole('link', { name: t('xr.nav.library') }).click();
  // The sample book is read in the background; the library counts what is there on each visit.
  const row = page.getByRole('row').filter({ hasText: 'بنك القلب' });
  await expect(async () => {
    await page.reload();
    await expect(row.getByRole('cell', { name: '10', exact: true })).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 60_000 });

  await accountMenu(page, t('xr.signOut'));
  await page.goto('/library');
  await expect(page).toHaveURL('/sign-in');
  await signInInUi(page, learner.email, learner.password);
  await page.getByRole('link', { name: t('xr.nav.library') }).click();
  await expect(page.getByRole('link', { name: 'بنك القلب' })).toBeVisible();
});

test('sign-in refuses a wrong password and keeps the visitor out', async ({ page }) => {
  const learner = newLearner('wrong-pass');
  await signUpInUi(page, learner);
  await page.context().clearCookies();
  await page.goto('/sign-in');
  await page.getByLabel(t('xr.auth.email')).fill(learner.email);
  await page.getByLabel(t('xr.auth.password')).fill('not the password at all');
  await page.getByRole('button', { name: t('xr.auth.signIn'), exact: true }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL('/sign-in');
});

test('forgotten password: the e-mailed link sets a new password that works', async ({ page }) => {
  const learner = newLearner('reset');
  await signUpInUi(page, learner);
  await page.context().clearCookies();
  await page.goto('/forgot-password');
  await page.getByLabel(t('xr.auth.email')).fill(learner.email);
  await page.getByRole('button', { name: t('xr.auth.sendLink') }).click();
  await expect(page.getByLabel(t('xr.auth.email'))).toHaveCount(0);

  await page.goto(await resetLinkFor(page, learner.email));
  await page.getByLabel(t('settings.password.new')).fill('the new password 1');
  await page.getByRole('button', { name: t('auth.reset.submit') }).click();
  await expect(page.getByText(t('auth.reset.done'))).toBeVisible();
  await signInInUi(page, learner.email, 'the new password 1');
});
