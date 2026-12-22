import { expect, test, type Page } from '@playwright/test';
import { api, sampleBank, signedUp } from './support-api.js';
import { otherPerson, shareBanks, statusOf } from './support-invites.js';
import {
  choose,
  finish,
  openSession,
  position,
  startSession,
  submitAnswer,
} from './support-study.js';
import { setChecked, t } from './support-text.js';
import { dialogOf, rowOf } from './support.js';

// Journeys 25 to 27: a person invited to a bank accepts only with the one-time code its owner
// hands over, studies it read only with their own private record, and loses it at once when the
// owner takes it back (M43, M49, DEC-51).

/** The owner's invitation through the screen; returns the code, shown this once. */
async function inviteInUi(page: Page, email: string, bank: string) {
  await page.goto('/sharing');
  await page.getByRole('button', { name: t('xr.share.invite.open') }).click();
  const drawer = dialogOf(page, t('xr.share.invite.title'));
  const send = drawer.getByRole('button', { name: t('xr.share.invite.send') });
  await expect(send).toBeDisabled();
  await setChecked(drawer.getByRole('checkbox', { name: bank }));
  await drawer.getByLabel(t('xr.share.invite.email')).fill('not-an-email');
  await send.click();
  await expect(drawer.getByText(t('xr.share.invite.email.bad'))).toBeVisible();
  await drawer.getByLabel(t('xr.share.invite.email')).fill(email);
  await send.click();
  await expect(drawer.getByText(t('xr.share.code.once'))).toBeVisible();
  const code = (await drawer.locator('.x-code').innerText()).trim();
  expect(code.length).toBeGreaterThanOrEqual(12);
  await drawer.getByRole('button', { name: t('xr.share.done') }).click();
  return code;
}

test('an invitation is accepted only with the code the owner hands over (M49)', async ({
  page,
  browser,
}) => {
  test.setTimeout(60_000);
  await signedUp(page, 'inviter');
  await sampleBank(page, 'Shared');
  const other = await otherPerson(browser, 'invitee');
  const code = await inviteInUi(page, other.learner.email, 'Shared');
  const row = rowOf(page, t('xr.share.tab.invitations'), other.learner.email);
  await expect(row.getByText(t('xr.share.invite.pending'))).toBeVisible();
  // Shown once: neither the list nor a reload holds it.
  await page.reload();
  await expect(row).toBeVisible();
  await expect(page.getByText(code)).toHaveCount(0);

  const learner = other.page;
  await learner.goto('/study/invites');
  await learner.getByRole('button', { name: t('xr.invites.review') }).click();
  await expect(learner.getByText(t('xr.invite.terms.private'))).toBeVisible();
  await learner.getByLabel(t('invites.code'), { exact: true }).fill('not-the-code');
  await learner.getByRole('button', { name: t('xr.invite.accept'), exact: true }).click();
  await expect(learner.getByText(t('invites.code.wrong'))).toBeVisible();
  await learner.getByLabel(t('invites.code'), { exact: true }).fill(code);
  await learner.getByRole('button', { name: t('xr.invite.accept'), exact: true }).click();
  // Accepting opens the bank itself, read only.
  await expect(learner.getByRole('heading', { level: 1, name: 'Shared' })).toBeVisible();
  await page.reload();
  await expect(row.getByText(t('xr.share.invite.active'))).toBeVisible();
  await other.context.close();
});

test('an invited learner studies the bank read only, with a record of their own (M43)', async ({
  page,
  browser,
}) => {
  test.setTimeout(60_000);
  await signedUp(page, 'owner');
  const bank = await sampleBank(page, 'Shared');
  const other = await otherPerson(browser, 'reader');
  await shareBanks(page, other, [bank.id]);
  const learner = other.page;
  await learner.goto('/library');
  await rowOf(learner, t('xr.lib.banks'), t('xr.g3.shared')).getByRole('link').click();
  await expect(learner).toHaveURL(`/library/shared/${bank.id}`);
  await learner.getByRole('tab', { name: new RegExp(`^${t('xr.lib.questions')}`) }).click();
  // Read only: no selection, no status, and a question that opens without an Edit button.
  const table = learner.getByRole('table', { name: t('xr.qb.title') });
  await expect(table.getByRole('row')).toHaveCount(11);
  await expect(table.getByRole('checkbox')).toHaveCount(0);
  await table.getByRole('link').first().click();
  await expect(learner).toHaveURL(/\/library\/shared\/[\w-]+\/questions\/[\w-]+$/);
  await expect(learner.getByRole('button', { name: t('xr.q.study') })).toHaveCount(1);
  await expect(learner.getByRole('button', { name: t('xr.q.edit') })).toHaveCount(0);
  const questionId = learner.url().split('/').pop() ?? '';
  // The server refuses what the screen does not offer: its owner's view, and an edit.
  expect(await statusOf(learner, 'GET', `/api/questions/${questionId}`)).toBe(404);
  expect(await statusOf(learner, 'GET', `/api/banks/${bank.id}`)).toBe(404);

  await learner.goto(`/library/shared/${bank.id}`);
  await learner.getByRole('button', { name: t('xr.g3.studyBank') }).click();
  await expect(position(learner, 1, 10)).toBeVisible();
  await choose(learner, 'A');
  await submitAnswer(learner);
  await finish(learner, 'tutor');
  await learner.goto('/study/history');
  await expect(rowOf(learner, t('xr.hub.history.caption'), '%')).toHaveCount(1);
  // The owner's own record has none of it.
  const mine = await api<{ sessions: unknown[] }>(page, 'GET', '/api/study/sessions');
  expect(mine.sessions).toEqual([]);
  await other.context.close();
});

test('revoking ends the access at once, on screen and on the server (M43, M51)', async ({
  page,
  browser,
}) => {
  test.setTimeout(60_000);
  await signedUp(page, 'revoker');
  const bank = await sampleBank(page, 'Shared');
  const other = await otherPerson(browser, 'revoked');
  await shareBanks(page, other, [bank.id]);
  const learner = other.page;
  const done = await startSession(learner, [bank.id], 'tutor', 1);
  await openSession(learner, 'tutor', done);
  await choose(learner, 'A');
  await submitAnswer(learner);
  await finish(learner, 'tutor');

  await page.goto('/sharing');
  const row = rowOf(page, t('xr.share.tab.invitations'), other.learner.email);
  await row.getByRole('button', { name: t('xr.share.revoke.open') }).click();
  const dialog = dialogOf(page, t('xr.share.revoke.title'));
  await dialog.getByRole('button', { name: t('xr.share.revoke'), exact: true }).click();
  await expect(row.getByText(t('xr.share.invite.revoked'))).toBeVisible();

  await learner.goto(`/library/shared/${bank.id}`);
  await expect(learner.getByText(t('xr.g3.accessEnded'))).toBeVisible();
  const start = { scope: { bankIds: [bank.id] }, kind: 'random', size: 1, mode: 'tutor' };
  expect(await statusOf(learner, 'POST', '/api/study/sessions', start)).toBe(404);
  // Their sessions on it end too: no question of the owner's is left open to them.
  expect(await statusOf(learner, 'GET', `/api/study/sessions/${done}`)).toBe(404);
  await other.context.close();
});
