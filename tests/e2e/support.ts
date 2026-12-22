import { expect, test, type Page } from '@playwright/test';
import { buildPdfFixtures, type PdfFixtures } from '../support/pdf-fixtures.js';
import type { Learner } from './support-api.js';
import { setChecked, t } from './support-text.js';

/** Signs up through the real screen (Arabic) and lands on the first-run welcome. */
export async function signUpInUi(page: Page, learner: Learner) {
  await page.goto('/sign-up');
  await page.getByLabel(t('auth.field.displayName')).fill(learner.name);
  await page.getByLabel(t('xr.auth.email')).fill(learner.email);
  await page.getByLabel(t('xr.auth.password')).fill(learner.password);
  await setChecked(page.getByRole('checkbox', { name: t('auth.field.terms') }));
  await page.getByRole('button', { name: t('xr.auth.signUp') }).click();
  await expect(page).toHaveURL('/welcome');
}

/** Signs in through the real screen and waits for Home. */
export async function signInInUi(page: Page, email: string, password: string) {
  await page.goto('/sign-in');
  await page.getByLabel(t('xr.auth.email')).fill(email);
  await page.getByLabel(t('xr.auth.password')).fill(password);
  await page.getByRole('button', { name: t('xr.auth.signIn'), exact: true }).click();
  await expect(page).toHaveURL('/');
}

/** Opens the account menu of the shell and picks one of its items. */
export async function accountMenu(page: Page, item: string) {
  await page.getByRole('button', { name: t('xr.account') }).click();
  await page.getByRole('menuitem', { name: item }).click();
}

/** The test PDFs, built once for the spec file; call the getter inside tests. */
export function usePdfFixtures() {
  let fx: PdfFixtures | undefined;
  test.beforeAll(async () => {
    fx = await buildPdfFixtures();
  });
  test.afterAll(() => fx?.cleanup());
  return () => {
    if (!fx) throw new Error('PDF fixtures not built');
    return fx;
  };
}

/** Opens a "more" menu by its button and picks one of its items. */
export async function pickFromMenu(page: Page, menu: string, item: string) {
  await page.getByRole('button', { name: menu }).first().click();
  await page.getByRole('menuitem', { name: item }).click();
}

/** An open dialog or drawer by its title. */
export const dialogOf = (page: Page, title: string) => page.getByRole('dialog', { name: title });

/** A row of the table with this caption, by a text it holds. */
export const rowOf = (page: Page, table: string, text: string) =>
  page.getByRole('table', { name: table }).getByRole('row').filter({ hasText: text });

/** A figure of a definition list: its label, then the value that follows it. */
export const statOf = (page: Page, label: string) =>
  page
    .locator('dl > div')
    .filter({ has: page.getByRole('term').filter({ hasText: label }) })
    .getByRole('definition')
    .first();

/** Signed out, asks for a new password; the screen answers the same whoever asks. */
export async function askForReset(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto('/forgot-password');
  await page.getByLabel(t('xr.auth.email')).fill(email);
  await page.getByRole('button', { name: t('xr.auth.sendLink') }).click();
  await expect(page.getByLabel(t('xr.auth.email'))).toHaveCount(0);
}

/** Follows a reset link, sets a new password, and signs in with it. */
export async function setNewPassword(page: Page, link: string, email: string) {
  await page.goto(link);
  await page.getByLabel(t('settings.password.new')).fill('the new password 1');
  await page.getByRole('button', { name: t('auth.reset.submit') }).click();
  await expect(page.getByText(t('auth.reset.done'))).toBeVisible();
  await signInInUi(page, email, 'the new password 1');
}
