import { expect, test, type Browser, type Page } from '@playwright/test';
import { signedUp } from './support-api.js';
import { confirmOperator } from './support-db.js';
import { t } from './support-text.js';
import { accountMenu, rowOf, signInInUi } from './support.js';

/** The server's declared operator in playwright.config.ts (QBANK_OPERATOR_EMAIL / _NAME). */
const OPERATOR = { email: 'operator@example.test', password: 'e2e operator password' };

/**
 * The operator's account outlives a run (one E2E database): created once, then signed in. Signing
 * up alone grants nothing: the shell confirms it, then the menu shows the administration.
 */
async function operatorPage(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ locale: 'ar-SA' });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const page = await context.newPage();
  const { password, email } = OPERATOR;
  const account = { email, password, displayName: 'أبو سالم', locale: 'ar', acceptTerms: true };
  // Refused when the account is already there from an earlier run.
  await page.request.post('/api/auth/sign-up', { data: account });
  await page.context().clearCookies();
  await confirmOperator(email);
  await signInInUi(page, email, password);
  await accountMenu(page, t('xr.operator'));
  await expect(page.getByRole('heading', { name: t('xr.op.title') })).toBeVisible();
  return page;
}

test('a note sent from Help reaches the operator, who marks it handled (M31, B1)', async ({
  page,
  browser,
}) => {
  const learner = await signedUp(page, 'feedback-op');
  const note = `The bank does not open ${Date.now()}`;
  await page.goto('/help');
  const send = page.getByRole('button', { name: t('xr.help.send') });
  await expect(send).toBeDisabled();
  await page.getByLabel(t('xr.help.feedback.ask')).fill(note);
  await send.click();
  await expect(page.getByText(t('xr.help.sent'))).toBeVisible();

  const operator = await operatorPage(browser);
  await operator.getByRole('tab', { name: t('xr.op.tab.feedback') }).click();
  const item = rowOf(operator, t('xr.op.tab.feedback'), note);
  await expect(item).toContainText(learner.email);
  await expect(item).toContainText('/help');
  await item.getByRole('button', { name: t('xr.op.handled') }).click();
  await expect(item).toHaveCount(0);
  await operator.context().close();
});

test('a forgotten password: the operator passes the link on, the user signs in (M31, B4)', async ({
  page,
  browser,
}) => {
  const learner = await signedUp(page, 'reset-op');
  await page.context().clearCookies();
  await page.goto('/forgot-password');
  await page.getByLabel(t('xr.auth.email')).fill(learner.email);
  await page.getByRole('button', { name: t('xr.auth.sendLink') }).click();
  await expect(page.getByLabel(t('xr.auth.email'))).toHaveCount(0);

  const operator = await operatorPage(browser);
  const request = rowOf(operator, t('xr.op.resets'), learner.email);
  await request.getByRole('button', { name: t('operator.resets.copy') }).click();
  await expect(request.getByRole('button', { name: t('operator.resets.copied') })).toBeVisible();
  const link = await operator.evaluate(() => navigator.clipboard.readText());
  expect(link).toContain('/reset-password#token=');
  await operator.context().close();

  await page.goto(link);
  await page.getByLabel(t('settings.password.new')).fill('the new password 1');
  await page.getByRole('button', { name: t('auth.reset.submit') }).click();
  await expect(page.getByText(t('auth.reset.done'))).toBeVisible();
  await signInInUi(page, learner.email, 'the new password 1');
});

test('the operator sees the import queue and the server state (DEC-40)', async ({ browser }) => {
  const operator = await operatorPage(browser);
  await operator.getByRole('tab', { name: t('xr.op.tab.queue') }).click();
  const [, atOnce = ''] = t('operator.queue.workers', { n: '#' }).split('#');
  await expect(operator.getByText(atOnce)).toBeVisible();
  await operator.getByRole('tab', { name: t('xr.op.tab.status') }).click();
  await expect(operator.getByText(t('xr.op.database'))).toBeVisible();
  await operator.context().close();
});

test('anyone else has no administration entry, and the server refuses the screen', async ({
  page,
}) => {
  await page.goto('/');
  await signedUp(page, 'not-op');
  await page.goto('/');
  await page.getByRole('button', { name: t('xr.account') }).click();
  await expect(page.getByRole('menuitem', { name: t('xr.help') })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: t('xr.operator') })).toHaveCount(0);
  await page.goto('/operator');
  await expect(page.getByText(t('error.operator_only'))).toBeVisible();
  await expect(page.getByRole('tab')).toHaveCount(0);
});
