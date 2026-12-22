import { expect, test } from '@playwright/test';
import { sampleBank, signedUp } from './support-api.js';
import { otherPerson, statusOf } from './support-invites.js';
import { startSession } from './support-study.js';
import { setChecked, t } from './support-text.js';

// Journey 34: what a person may not see, or cannot reach, says so plainly and leaks nothing; and
// what a visitor reads before an account: the service, its terms and its privacy (UI-01, M14).

test('signed out, every private page goes to sign-in and then on to where it was going', async ({
  page,
}) => {
  const learner = await signedUp(page, 'gate');
  await page.context().clearCookies();
  for (const path of ['/library', '/study', '/analytics', '/imports', '/settings', '/sharing']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/sign-in/);
  }
  await page.getByLabel(t('xr.auth.email')).fill(learner.email);
  await page.getByLabel(t('xr.auth.password')).fill(learner.password);
  await page.getByRole('button', { name: t('xr.auth.signIn'), exact: true }).click();
  await expect(page.getByRole('navigation', { name: t('xr.nav.main') })).toBeVisible();
});

test("another person's session, question and bank are not found, on screen and on the server", async ({
  page,
  browser,
}) => {
  await signedUp(page, 'mine');
  const bank = await sampleBank(page);
  const session = await startSession(page, [bank.id], 'tutor', 1);
  const item = await page.request.get(`/api/study/sessions/${session}/items/0`);
  const { questionId } = (await item.json()) as { questionId: string };
  const other = await otherPerson(browser, 'stranger');
  await other.page.goto('/');
  const refused = {
    [`/study/sessions/${session}`]: `/api/study/sessions/${session}`,
    [`/exam/sessions/${session}`]: `/api/study/sessions/${session}/exam`,
    [`/study/sessions/${session}/summary`]: `/api/study/sessions/${session}/summary`,
    [`/questions/${questionId}`]: `/api/questions/${questionId}`,
    [`/library/${bank.id}`]: `/api/banks/${bank.id}`,
  };
  for (const [screen, path] of Object.entries(refused)) {
    expect([path, await statusOf(other.page, 'GET', path)]).toEqual([path, 404]);
    await other.page.goto(screen);
    await expect(other.page.locator('.x-empty, .x-callout').first()).toBeVisible();
    await expect(other.page.getByText('Medicine')).toHaveCount(0);
  }
  await other.context.close();
});

test('an address that does not exist says so and leads home', async ({ page }) => {
  await signedUp(page, 'nowhere');
  await page.goto('/no/such/page');
  await expect(page.getByText(t('xr.state.not-found.title'))).toBeVisible();
  await page.getByRole('button', { name: t('xr.state.home') }).click();
  await expect(page).toHaveURL('/');
});

test('a server that does not answer says so, never shows a sign-in, and recovers', async ({
  page,
}) => {
  await signedUp(page, 'unreachable');
  await page.route('**/api/meta', (route) => route.fulfill({ status: 502, body: '' }));
  await page.goto('/library');
  await expect(page.getByText(t('xr.state.unreachable.title'))).toBeVisible();
  await expect(page.getByLabel(t('xr.auth.password'))).toHaveCount(0);
  await page.unroute('**/api/meta');
  await page.getByRole('button', { name: t('xr.state.retry') }).click();
  await expect(page.getByRole('navigation', { name: t('xr.nav.main') })).toBeVisible();
});

test('a visitor reads what the service does, its terms and privacy, then starts sign-up', async ({
  page,
}) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { level: 1, name: t('xr.landing.headline') }),
  ).toBeVisible();
  await expect(page.getByText(t('xr.landing.private'))).toBeVisible();
  await page.getByRole('link', { name: t('legal.privacy.title') }).click();
  await expect(page).toHaveURL('/privacy');
  await expect(
    page.getByRole('heading', { level: 1, name: t('legal.privacy.title') }),
  ).toBeVisible();
  await page.goto('/terms');
  await expect(page.getByRole('heading', { level: 1, name: t('legal.terms.title') })).toBeVisible();
  expect(await page.getByRole('heading', { level: 2 }).count()).toBeGreaterThan(2);
  await page.goto('/');
  await page.getByRole('button', { name: t('xr.landing.signUp') }).click();
  await expect(page).toHaveURL('/sign-up');
  // The account asks for the terms: without them there is none.
  await page.getByLabel(t('auth.field.displayName')).fill('No Terms');
  await page.getByLabel(t('xr.auth.email')).fill('no-terms@example.test');
  await page.getByLabel(t('xr.auth.password')).fill('e2e password long');
  await page.getByRole('button', { name: t('xr.auth.signUp') }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL('/sign-up');
  await setChecked(page.getByRole('checkbox', { name: t('auth.field.terms') }));
});

test('Help answers, and the support report counts without naming any file or content (M14)', async ({
  page,
}) => {
  await signedUp(page, 'help');
  await sampleBank(page, 'A private bank name');
  await page.goto('/help');
  await page.getByLabel(t('xr.help.search')).fill('zzzz');
  await expect(page.getByText(t('xr.help.noMatch'), { exact: true })).toBeVisible();
  await page.getByRole('button', { name: t('support.build') }).click();
  await expect(page.getByText('"banks": 1')).toBeVisible();
  await expect(page.getByText('A private bank name')).toHaveCount(0);
});
