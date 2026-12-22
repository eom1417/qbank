import { expect, test, type Browser, type Page } from '@playwright/test';
import { msToNext, throttle } from './next-latency.js';
import { sampleBank, signedUp, WEB_URL } from './support-api.js';
import { answerKeysIn, chooseSaved, next, position, submitAll } from './support-study.js';
import { percent, setChecked, t, x } from './support-text.js';
import { dialogOf, rowOf } from './support.js';

// Journey 24: an exam link taken by a stranger under its rules, and an API share read by an
// agent with its key; both shown once, paused and ended by their owner (M30, M34, DEC-31).

const SIZE = 10;

/** The owner's new exam link through the drawer; returns the address, shown this once. */
async function publishExam(page: Page) {
  await page.goto('/sharing?tab=links');
  await page.getByRole('button', { name: t('xr.share.link.new') }).click();
  const drawer = dialogOf(page, t('xr.share.link.new'));
  await drawer.getByLabel(t('xr.share.link.title'), { exact: true }).fill('Unit exam');
  await drawer.getByLabel(t('xr.share.link.time')).selectOption('20');
  const create = drawer.getByRole('button', { name: t('xr.share.link.create') });
  // Nothing is published before the owner confirms the right to share.
  await expect(create).toBeDisabled();
  await setChecked(drawer.getByRole('checkbox', { name: t('sharing.form.rights') }));
  await create.click();
  await expect(drawer.getByText(t('xr.share.link.once'))).toBeVisible();
  const link = (await drawer.locator('.x-code').innerText()).trim();
  expect(link).toMatch(/\/t\/qbt_[A-Za-z0-9_-]{43}$/);
  await drawer.getByRole('button', { name: t('xr.share.close') }).click();
  return link;
}

/** Every question answered with A; the second one shows at once on a slow line (M34 U3). */
async function answerAll(taker: Page) {
  for (let i = 1; i <= SIZE; i++) {
    await expect(position(taker, i, SIZE)).toBeVisible();
    await chooseSaved(taker, 'A');
    await expect(taker.getByText(x('answer.correct'), { exact: true })).toHaveCount(0);
    if (i === 1) {
      const ms = await msToNext(taker, x('bar.position', { n: 2, total: SIZE }));
      expect(ms).toBeLessThanOrEqual(200);
    } else if (i < SIZE) await next(taker);
  }
}

/** A stranger with no account takes the exam as Sara; returns the score they were shown. */
async function takeAsStranger(browser: Browser, link: string) {
  const stranger = await browser.newContext({ locale: 'ar-SA' });
  const taker = await stranger.newPage();
  const told: string[] = [];
  taker.on('response', (response) => {
    if (!response.url().includes('/api/take/')) return;
    void response.json().then(
      (body: unknown) => told.push(...answerKeysIn(body)),
      () => undefined,
    );
  });
  await taker.goto(link);
  await expect(taker.getByRole('heading', { level: 1, name: 'Unit exam' })).toBeVisible();
  const start = taker.getByRole('button', { name: t('xr.take.start') });
  await expect(start).toBeDisabled();
  await taker.getByLabel(t('xr.take.name'), { exact: true }).fill('Sara');
  await start.click();
  // The twenty minutes the owner chose, as minutes and seconds (M34 U1).
  await expect(taker.getByRole('timer')).toContainText(/20:00|19:\d{2}/);
  await throttle(taker);
  await answerAll(taker);
  expect(told).toEqual([]);
  await submitAll(taker, 'exam');
  await expect(taker.getByRole('heading', { name: t('take.result.title') })).toBeVisible();
  const score = await taker.getByText(percent('\\d+')).innerText();
  // Score only, as the owner chose: neither the answers nor the right ones.
  await expect(taker.getByRole('table')).toHaveCount(0);
  await stranger.close();
  return score;
}

test('an exam link: a stranger takes it under its rules, the owner sees the attempt (M30, M34)', async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  await signedUp(page, 'sharing');
  const bank = await sampleBank(page);
  const link = await publishExam(page);
  const score = await takeAsStranger(browser, link);
  await page.reload();
  await expect(page.getByText(link)).toHaveCount(0);

  await page.goto(`/banks/${bank.id}/channels`);
  await rowOf(page, t('sharing.title'), 'Unit exam')
    .getByRole('button', { name: t('sharing.details.show') })
    .click();
  const drawer = dialogOf(page, 'Unit exam');
  await drawer.getByRole('tab', { name: t('sharing.view.results') }).click();
  await expect(rowOf(page, t('sharing.view.results'), 'Sara')).toContainText(score);
});

test('a paused link takes nobody, a resumed one does, an ended one is closed for good (M30)', async ({
  page,
  browser,
}) => {
  await signedUp(page, 'sharing-pause');
  await sampleBank(page);
  const link = await publishExam(page);
  const stranger = await (await browser.newContext({ locale: 'ar-SA' })).newPage();
  const row = rowOf(page, t('xr.share.tab.links'), 'Unit exam');
  await row.getByRole('button', { name: t('xr.share.pause') }).click();
  await expect(row.getByText(t('xr.share.link.paused'), { exact: true })).toBeVisible();
  await stranger.goto(link);
  await expect(stranger.getByText(t('xr.take.paused'), { exact: true })).toBeVisible();
  await row.getByRole('button', { name: t('xr.share.resume') }).click();
  await expect(row.getByText(t('xr.share.link.active'), { exact: true })).toBeVisible();
  await stranger.reload();
  await expect(stranger.getByRole('button', { name: t('xr.take.start') })).toBeVisible();
  await row.getByRole('button', { name: t('xr.share.end') }).click();
  await expect(row.getByText(t('xr.share.link.ended'), { exact: true })).toBeVisible();
  await stranger.reload();
  await expect(stranger.getByText(t('xr.take.closed'), { exact: true })).toBeVisible();
  await stranger.context().close();
});

test('a bank’s Sharing tab leads to its links and program keys', async ({ page }) => {
  await signedUp(page, 'share-entry');
  const bank = await sampleBank(page);
  await page.goto(`/library/${bank.id}`);
  await page.getByRole('tab', { name: t('xr.lib.sharing') }).click();
  await page.getByRole('button', { name: t('xr.bank.shares') }).click();
  await expect(page).toHaveURL(`/banks/${bank.id}/channels`);
  await expect(page.getByRole('button', { name: t('xr.channels.agent.new') })).toBeVisible();
});

test('an API share: its key shown once, used by an agent, paused and resumed (M30)', async ({
  page,
  request,
}) => {
  await signedUp(page, 'channels');
  const bank = await sampleBank(page);
  await page.goto(`/banks/${bank.id}/channels`);
  await page.getByRole('button', { name: t('xr.channels.agent.new') }).click();
  const form = dialogOf(page, t('xr.channels.agent.new'));
  await setChecked(form.getByRole('radio', { name: t('sharing.preset.api') }));
  await form.getByLabel(t('sharing.form.name'), { exact: true }).fill('Study bot');
  // Publishing without the rights confirmation is refused on the spot.
  await form.getByRole('button', { name: t('sharing.form.publish') }).click();
  await expect(form.getByText(t('sharing.form.rights.required'))).toBeVisible();
  await setChecked(form.getByRole('checkbox', { name: t('sharing.form.rights') }));
  await form.getByRole('button', { name: t('sharing.form.publish') }).click();
  const secret = dialogOf(page, t('sharing.secret.keyTitle'));
  const key = await secret.getByText(/^qbc_/).first().innerText();
  expect(key).toMatch(/^qbc_[A-Za-z0-9_-]{43}$/);
  await secret.getByRole('button', { name: t('sharing.secret.hide') }).click();
  // The agent: no browser, no cookie, only the key.
  const batch = (name: string) =>
    request.post(`${WEB_URL}/api/channel/v1/batches`, {
      headers: { authorization: `Bearer ${key}` },
      data: { key: name },
    });
  const today = await batch('today');
  expect(today.ok()).toBe(true);
  const sent = ((await today.json()) as { questions: unknown[] }).questions.length;
  expect(sent).toBeGreaterThan(0);

  // Shown once: after a reload only its first characters remain.
  await page.reload();
  await rowOf(page, t('sharing.title'), 'Study bot')
    .getByRole('button', { name: t('sharing.details.show') })
    .click();
  await expect(page.getByText(key)).toHaveCount(0);
  const drawer = dialogOf(page, 'Study bot');
  await expect(drawer.getByText(key.slice(0, 10), { exact: false })).toBeVisible();
  await drawer.getByRole('tab', { name: t('sharing.view.stats') }).click();
  await expect(drawer.getByText(`${sent}/${SIZE}`, { exact: true })).toBeVisible();
  await drawer.getByRole('button', { name: t('sharing.pause') }).click();
  await expect(drawer.getByText(t('sharing.status.paused'), { exact: false })).toBeVisible();
  expect((await batch('paused')).ok()).toBe(false);
  await drawer.getByRole('button', { name: t('sharing.resume') }).click();
  await expect(drawer.getByRole('button', { name: t('sharing.pause') })).toBeVisible();
  expect((await batch('again')).ok()).toBe(true);
});
