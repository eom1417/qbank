import { expect, test, type Page } from '@playwright/test';
import { sampleBank, signedUp } from './support-api.js';
import { openSession, startSession } from './support-study.js';
import { setChecked, t, tEn, x, xEn } from './support-text.js';
import { signInInUi } from './support.js';

// Journeys 32 and 33: what a person sets follows their account to every browser: appearance,
// light or dark, text size, language and direction, study defaults and reminders (UI-25, M51).

const html = (page: Page) => page.locator('html');

/** Waits for the account to keep what `act` changes, as each setting saves at once. */
async function savedBy(page: Page, act: () => Promise<void>) {
  const saved = page.waitForResponse(
    (r) => r.url().endsWith('/api/account') && r.request().method() === 'PATCH' && r.ok(),
  );
  await act();
  await saved;
}

test('appearance, dark theme and text size are saved to the account and follow it (UI-25)', async ({
  page,
  browser,
}) => {
  const learner = await signedUp(page, 'appearance');
  await page.goto('/settings?section=appearance');
  await expect(html(page)).toHaveAttribute('data-x-appearance', 'clinic');
  for (const look of ['calm', 'warm'] as const) {
    await savedBy(page, () => page.getByRole('radio', { name: x(`appearance.${look}`) }).click());
    await expect(html(page)).toHaveAttribute('data-x-appearance', look);
  }
  await savedBy(page, () => page.getByRole('radio', { name: x('theme.dark') }).click());
  await savedBy(page, () => page.getByRole('button', { name: x('reading.larger') }).click());

  // Another browser, signed in to the same account: the same look, in the study workspace too.
  const other = await (await browser.newContext({ locale: 'ar-SA' })).newPage();
  await signInInUi(other, learner.email, learner.password);
  const expectSame = async (on: Page) => {
    await expect(html(on)).toHaveAttribute('data-x-appearance', 'warm');
    await expect(html(on)).toHaveAttribute('data-x-theme', 'dark');
    await expect(html(on)).toHaveAttribute('data-x-step', '4');
  };
  await expectSame(other);
  const bank = await sampleBank(other);
  await openSession(other, 'tutor', await startSession(other, [bank.id], 'tutor', 1));
  await expectSame(other);
  await other.context().close();
});

test('English turns the page left to right, everywhere, and the account keeps it; Arabic turns it back', async ({
  page,
  browser,
}) => {
  const learner = await signedUp(page, 'language');
  await page.goto('/settings?section=language');
  await expect(html(page)).toHaveAttribute('dir', 'rtl');
  await expect(html(page)).toHaveAttribute('lang', 'ar');
  await savedBy(page, () => page.getByRole('radio', { name: 'English' }).click());
  await expect(html(page)).toHaveAttribute('dir', 'ltr');
  await expect(html(page)).toHaveAttribute('lang', 'en');
  await expect(
    page.getByRole('heading', { level: 1, name: tEn('xr.settings.title') }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('heading', { level: 1, name: tEn('xr.settings.title') }),
  ).toBeVisible();

  const other = await (await browser.newContext({ locale: 'ar-SA' })).newPage();
  await signInInUi(other, learner.email, learner.password);
  await expect(html(other)).toHaveAttribute('dir', 'ltr');
  await expect(other.getByRole('link', { name: tEn('xr.nav.library') })).toBeVisible();
  // The study workspace has its own words: they follow the same choice.
  const bank = await sampleBank(other);
  await other.goto(`/study/sessions/${await startSession(other, [bank.id], 'tutor', 1)}`);
  await expect(other.getByRole('group', { name: xEn('answer.legend') })).toBeVisible();
  await other.context().close();

  await page.goto('/settings?section=language');
  await savedBy(page, () => page.getByRole('radio', { name: 'العربية' }).click());
  await expect(html(page)).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { level: 1, name: t('xr.settings.title') })).toBeVisible();
});

test('study starts with the saved session size; a size out of range is refused (UI-25)', async ({
  page,
}) => {
  await signedUp(page, 'defaults');
  await sampleBank(page);
  await page.goto('/settings?section=study');
  const size = page.getByLabel(t('settings.study.sessionSize'), { exact: true });
  await size.fill('0');
  await expect(page.getByText(t('field.outOfRange'))).toBeVisible();
  await savedBy(page, () => size.fill('30'));
  await page.goto('/study');
  await expect(page.getByRole('radio', { name: '30', exact: true })).toBeChecked();
});

test('a study reminder is kept with its time (M44, M14)', async ({ page }) => {
  await signedUp(page, 'reminder');
  await page.goto('/settings?section=goals');
  const first = page.getByLabel(t('xr.goal.first'), { exact: true });
  const saved = page.waitForResponse(
    (r) => r.url().endsWith('/api/goals/weekly') && r.request().method() === 'PUT' && r.ok(),
  );
  await first.fill('18:30');
  await saved;
  await page.reload();
  await expect(first).toHaveValue('18:30');
});

test('name and password change in Settings; a wrong current password changes nothing', async ({
  page,
}) => {
  const learner = await signedUp(page, 'profile');
  await page.goto('/settings?section=account');
  await page.getByLabel(t('xr.settings.name'), { exact: true }).fill('A new name');
  await page.getByRole('button', { name: t('settings.save'), exact: true }).click();
  await expect(page.getByText(t('settings.saved'))).toBeVisible();
  await page.reload();
  await expect(page.getByLabel(t('xr.settings.name'), { exact: true })).toHaveValue('A new name');
  const change = async (current: string) => {
    await page.getByLabel(t('settings.password.current'), { exact: true }).fill(current);
    await page.getByLabel(t('settings.password.new')).fill('the new password 1');
    await page.getByRole('button', { name: t('settings.password.submit') }).click();
  };
  await change('not the password');
  await expect(page.getByText(t('settings.password.done'))).toHaveCount(0);
  await expect(page.locator('.x-field-error, .x-inline-status').first()).toBeVisible();
  await change(learner.password);
  await expect(page.getByText(t('settings.password.done'))).toBeVisible();
  await page.context().clearCookies();
  await signInInUi(page, learner.email, 'the new password 1');
});
