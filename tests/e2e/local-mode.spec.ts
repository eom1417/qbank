import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { LOCAL_DATA_DIR, LOCAL_WEB_URL } from '../../playwright.config.js';
import { choose, finish, submitAnswer } from './support-study.js';
import { t } from './support-text.js';
import { dialogOf } from './support.js';

// Journey 35, local mode (DEC-31): no account to create, a browser pairs with the install's
// code; then the product as installed (PGlite) from the first book to a restored backup
// (FR-25-002…005, M17.2, M18.1), and the real providers kit behind its screen (UI-24).

const code = () => readFileSync(join(LOCAL_DATA_DIR, 'pairing-token'), 'utf8').trim();
const at = (path: string) => `${LOCAL_WEB_URL}${path}`;

/** A fresh load: from `/` a link that only adds `#pair=` would not reload the page. */
async function pair(page: Page) {
  await page.goto('about:blank');
  await page.goto(at(`/#pair=${code()}`));
  await expect(page.getByRole('navigation', { name: t('xr.nav.main') })).toBeVisible();
}

const empty = (page: Page) => page.getByText(t('xr.home.first'), { exact: true });

async function backUpNow(page: Page) {
  await page.goto(at('/settings?section=data'));
  await page.getByRole('button', { name: t('backup.now.make') }).click();
  await expect(page.getByText(t('backup.reason.manual'), { exact: false }).first()).toBeVisible();
}

/** Restores the newest backup from its preview; the restore reloads the app. */
async function restoreNewest(page: Page) {
  await page.goto(at('/settings?section=data'));
  await page
    .getByRole('button', { name: t('backup.open') })
    .first()
    .click();
  const dialog = dialogOf(page, t('backup.restore'));
  // What the backup holds, beside what is here now, before anything changes.
  await expect(dialog.getByText(t('backup.inBackup'), { exact: false })).toBeVisible();
  await expect(dialog.getByText(t('backup.now'), { exact: false })).toBeVisible();
  const reloaded = page.waitForEvent('load');
  await dialog.getByRole('button', { name: t('backup.restore.confirm') }).click();
  await reloaded;
}

/** Erases everything on the install, after typing the word. */
async function eraseEverything(page: Page) {
  await page.goto(at('/settings?section=data'));
  await page.getByRole('button', { name: t('xr.data.delete.open') }).click();
  const dialog = dialogOf(page, t('xr.data.delete.title'));
  const erase = dialog.getByRole('button', { name: t('xr.data.delete'), exact: true });
  await expect(erase).toBeDisabled();
  await dialog.getByRole('textbox').fill(t('xr.data.word'));
  await erase.click();
  await page.waitForURL(at('/'));
}

const createBank = (page: Page, name: string) =>
  page.request.post(at('/api/banks'), { headers: { origin: LOCAL_WEB_URL }, data: { name } });

test('a pairing link opens the local QBank, with no sign-up anywhere', async ({ page }) => {
  await pair(page);
  await expect(page).toHaveURL(at('/'));
  await page.getByRole('button', { name: t('xr.account') }).click();
  await expect(page.getByRole('menuitem', { name: t('xr.settings') })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: t('xr.signOut') })).toHaveCount(0);
  await page.goto(at('/settings?section=devices'));
  await expect(page.locator('.x-code')).toContainText(`#pair=${code()}`);
  // From this computer the phone needs the network address: QBank says how to share it.
  await expect(page.getByText(t('local.devices.lanOff'))).toBeVisible();
  for (const file of ['/manifest.json', '/sw.js', '/icon-192.png'])
    expect((await page.request.get(at(file))).status()).toBe(200);
  await page.goto(at('/sign-up'));
  await expect(page).toHaveURL(at('/'));
});

test('another browser is asked for the code, and a wrong one is refused', async ({ page }) => {
  await page.goto(LOCAL_WEB_URL);
  await expect(page.getByRole('heading', { name: t('local.pair.title') })).toBeVisible();
  await expect(page.getByRole('button', { name: t('xr.auth.signIn') })).toHaveCount(0);
  const field = page.getByLabel(t('local.pair.code'), { exact: true });
  await field.fill('not-the-code');
  await page.getByRole('button', { name: t('local.pair.submit') }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await field.fill(code());
  await page.getByRole('button', { name: t('local.pair.submit') }).click();
  await expect(page.getByRole('navigation', { name: t('xr.nav.main') })).toBeVisible();
});

test('backs up now, and a restore is previewed before anything changes (M17.2)', async ({
  page,
}) => {
  await pair(page);
  await backUpNow(page);
  // A bank made after the backup is gone once the backup is restored.
  expect((await createBank(page, 'Made after the backup')).ok()).toBe(true);
  await page.goto(at('/library'));
  await expect(page.getByRole('link', { name: 'Made after the backup' })).toBeVisible();
  await restoreNewest(page);
  await pair(page);
  await page.goto(at('/library'));
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Made after the backup' })).toHaveCount(0);
});

test('the installed QBank from its first book to a restored backup (FR-25, JY-16)', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await pair(page);
  // An earlier run cut short may have left something behind.
  await eraseEverything(page);
  await pair(page);
  const bank = (await (await createBank(page, 'Installed bank')).json()) as { id: string };
  await page.request.post(at(`/api/banks/${bank.id}/imports/sample`), {
    headers: { origin: LOCAL_WEB_URL },
    data: {},
  });
  await page.goto(at(`/study?bank=${bank.id}`));
  const start = page.getByRole('button', { name: t('xr.build.start.tutor', { n: 10 }) });
  await expect(async () => {
    await page.reload();
    await expect(start).toBeEnabled({ timeout: 2000 });
  }).toPass({ timeout: 60_000 });
  await start.click();
  await choose(page, 'A');
  await submitAnswer(page);
  await finish(page, 'tutor');

  await page.goto(at(`/banks/${bank.id}/export`));
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: t('export.download') }).click();
  expect((await download).suggestedFilename()).toMatch(/\.zip$/);

  await backUpNow(page);
  await eraseEverything(page);
  await pair(page);
  await expect(empty(page)).toBeVisible();
  await restoreNewest(page);
  // The restore replaced every session too: this browser pairs again and finds it all back.
  await pair(page);
  await page.goto(at('/library'));
  await expect(page.getByRole('link', { name: 'Installed bank' })).toBeVisible();
  // Leave the install empty again: the other local tests share it.
  await eraseEverything(page);
});

test('feedback opens a GitHub issue filled in by the owner, on their own install (M28.2)', async ({
  page,
  context,
}) => {
  await context.route('https://github.com/**', (route) => route.fulfill({ body: 'issue form' }));
  await pair(page);
  await page.goto(at('/help'));
  await page.getByLabel(t('xr.help.feedback.ask')).fill('Importing the heart file');
  const popup = page.waitForEvent('popup');
  await page.getByRole('button', { name: t('feedback.open') }).click();
  const issue = new URL((await popup).url());
  expect(issue.hostname).toBe('github.com');
  expect(issue.pathname).toMatch(/\/issues\/new$/);
  expect(issue.searchParams.get('title')).toContain('Importing the heart file');
});

test('the providers screen lists the kit’s providers; Codex can sign in with no terminal (UI-24, FR-20-003)', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await pair(page);
  await page.goto(at('/settings?section=ai'));
  await page.getByRole('button', { name: t('xr.ai.manage') }).click();
  await expect(page).toHaveURL(at('/settings/providers'));
  await expect(page.getByText(t('ai.disclosure.external'))).toBeVisible();
  for (const provider of ['Codex', 'Claude'])
    await expect(page.getByRole('heading', { name: provider, exact: true }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: t('providers.refreshAll') })).toBeEnabled();
  const setup = page.getByLabel(t('providers.codex.setup'));
  await setup.selectOption('managed');
  await expect(setup).toHaveValue('managed');
  await expect(page.getByRole('button', { name: t('providers.signIn') }).first()).toBeVisible({
    timeout: 20_000,
  });
  // Back to the Codex on this computer, for the next run.
  await setup.selectOption('existing');
  await expect(setup).toHaveValue('existing');
});
