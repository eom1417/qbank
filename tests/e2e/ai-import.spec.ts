import { expect, test, type Page } from '@playwright/test';
import {
  createBank,
  heldQuestions,
  importPdf,
  question,
  sampleBank,
  signedUp,
} from './support-api.js';
import { mockJob, mockReadyProvider, pageReading, pipelineJob, stoppedJob } from './support-ai.js';
import { choose, openSession, startSession, submitAnswer } from './support-study.js';
import { setChecked, t } from './support-text.js';
import { usePdfFixtures } from './support.js';

// The owner's own AI at import: optional, off until chosen, told what it sends (FR-20-003,
// UAT-077, DEC-54); the light or strong choice and the pipeline's report (Q14, Q59); and the
// page as it was read, put right in the editor (M34 Q26). See support-ai.ts for what is mocked.

const fixtures = usePdfFixtures();
const capability = (page: Page, name: 'verify' | 'reading') =>
  page.getByRole('switch', { name: t(`xr.imp.cap.${name}`) });

/** Picks a book on the import screen: what the import will do is chosen once there is a file. */
async function chooseBook(page: Page) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: t('xr.imp.drop.choose') }).click();
  await (await chooser).setFiles([fixtures().english]);
}

/** Settings › AI: imports may use this provider (it turns nothing on by itself). */
async function useProvider(page: Page, name: string) {
  await page.goto('/settings?section=ai');
  await page.getByLabel(t('xr.ai.provider')).selectOption({ label: name });
}

test('with no AI the import says so; with one, nothing is on until chosen, and it says what it sends', async ({
  page,
}) => {
  await signedUp(page, 'disclose');
  await createBank(page, 'Medicine');
  await page.goto('/imports');
  await chooseBook(page);
  await expect(page.getByText(t('xr.imp.ai.none'))).toBeVisible();
  await expect(capability(page, 'verify')).toBeDisabled();

  await mockReadyProvider(page, { models: [{ slug: 'm1', name: 'Model One' }] });
  await useProvider(page, 'Claude');
  await page.goto('/imports');
  await chooseBook(page);
  await expect(page.getByText(t('xr.imp.ai.provider', { provider: 'Claude' }))).toBeVisible();
  const switches = page.getByRole('switch');
  expect(await switches.count()).toBeGreaterThanOrEqual(8);
  await expect(page.getByRole('switch', { checked: true })).toHaveCount(0);
  await expect(page.getByText(t('xr.imp.cap.verify.sends'))).toBeVisible();
  const terms = page.getByText(t('ai.disclosure.external'), { exact: false });
  await expect(terms).toHaveCount(0);
  await setChecked(capability(page, 'verify'));
  await expect(terms).toBeVisible();
  // Roughly what it uses of the subscription (M27).
  await expect(page.getByText(t('triage.usage'), { exact: false })).toBeVisible();
  await expect(page.getByRole('switch', { checked: true })).toHaveCount(1);
  await expect(page.getByRole('checkbox', { name: t('xr.imp.ai.consent') })).not.toBeChecked();
});

test('what may be asked of the AI by hand is off until switched on in Settings (DEC-54)', async ({
  page,
}) => {
  await signedUp(page, 'ai-actions');
  await mockReadyProvider(page, { models: [{ slug: 'm1', name: 'Model One' }] });
  await page.goto('/settings?section=ai');
  const help = (name: 'explain' | 'classify') =>
    page.getByRole('switch', { name: t(`xr.imp.cap.${name}`) });
  await expect(help('explain')).toBeDisabled();
  await useProvider(page, 'Claude');
  await expect(help('explain')).toBeEnabled();
  await expect(page.getByRole('switch', { checked: true })).toHaveCount(0);
  const bank = await sampleBank(page);
  const answered = async () => {
    await openSession(page, 'tutor', await startSession(page, [bank.id], 'tutor', 1));
    await choose(page, 'A');
    await submitAnswer(page);
  };
  const ask = page.getByRole('button', { name: /Claude/ });
  await answered();
  await expect(ask).toHaveCount(0);
  await page.goto('/settings?section=ai');
  await setChecked(help('explain'));
  await page.reload();
  await expect(help('explain')).toBeChecked();
  await expect(help('classify')).not.toBeChecked();
  await answered();
  await expect(ask).toBeVisible();
});

test('light or strong is chosen and sent; the report says what the pipeline did (Q14, Q59)', async ({
  page,
}) => {
  const models = ['claude-haiku-5-5', 'claude-opus-5-5'].map((slug) => ({ slug, name: slug }));
  await mockReadyProvider(page, { models });
  await signedUp(page, 'tier');
  await createBank(page, 'Medicine');
  await useProvider(page, 'Claude');
  await page.goto('/imports');
  await chooseBook(page);
  const strong = page.getByRole('radio', { name: t('xr.g5.tier.strong') });
  await expect(strong).toHaveCount(0);
  await setChecked(capability(page, 'verify'));
  await expect(page.getByRole('radio', { name: t('xr.g5.tier.light') })).toBeChecked();
  await strong.click();
  await setChecked(page.getByRole('checkbox', { name: new RegExp(`^${t('xr.imp.rights')}`) }));
  const start = page.getByRole('button', { name: t('xr.imp.start', { n: 1 }) });
  // Nothing is sent to an AI before the person agrees to it.
  await expect(start).toBeDisabled();
  await setChecked(page.getByRole('checkbox', { name: t('xr.imp.ai.consent') }));
  let upload = '';
  await page.route('**/api/banks/*/imports', async (route) => {
    upload = route.request().postDataBuffer()?.toString('latin1') ?? '';
    await route.fulfill({ status: 201, json: pipelineJob });
  });
  await start.click();
  await expect.poll(() => upload).toMatch(/name="aiTier"\r\n\r\nstrong/);
  expect(upload).toMatch(/name="aiMode"\r\n\r\npipeline/);

  await mockJob(page, pipelineJob);
  await page.goto(`/imports/${pipelineJob.id}`);
  const facts = page.getByRole('list', { name: t('xr.g5.job.facts') });
  await expect(facts).toContainText(t('import.tier.strong'));
  await expect(facts).toContainText(t('import.family.printed_key'));
  await expect(page.getByText(t('import.report.unmeasured'))).toBeVisible();
  const unknown = facts.getByRole('listitem').filter({ hasText: t('import.report.unknownPages') });
  await expect(unknown).toContainText('3');
});

test('an AI stop says what to do, with the way to the providers screen (M27)', async ({ page }) => {
  await signedUp(page, 'guidance');
  await mockJob(page, stoppedJob);
  await page.goto(`/imports/${stoppedJob.id}`);
  await expect(page.getByText(t('ai.status.no_quota'), { exact: false })).toBeVisible();
  await page.getByRole('link', { name: t('import.ai.openProviders') }).click();
  await expect(page).toHaveURL(/\/settings\/providers$/);
});

test('the page as read: a part given a new role, the question built again (Q26)', async ({
  page,
}) => {
  await signedUp(page, 'page-reading');
  const bank = await createBank(page, 'Medicine');
  await importPdf(page, bank.id, fixtures().english);
  const [id = ''] = await heldQuestions(page, bank.id);
  const { version } = await question(page, id);
  const whole = await (await page.request.get(`/api/questions/${id}`)).json();
  await page.route(`**/api/questions/${id}/page-reading`, (route) =>
    route.fulfill({ json: pageReading(id, version) }),
  );
  let sent: unknown = null;
  await page.route(`**/api/questions/${id}/reassemble`, async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ json: { ...whole, version: version + 1 } });
  });
  await page.goto(`/questions/${id}/edit`);
  await page.getByRole('button', { name: t('xr.g5.read.open') }).click();
  const part = (n: number) => page.locator(`rect[data-unit="p1-u${n}"]`);
  await expect(page.getByText(t('xr.g5.read.pick'))).toBeVisible();
  // Another question's line is drawn but cannot be chosen.
  await expect(part(5)).not.toHaveAttribute('role', 'button');
  const rebuild = (n: number) =>
    page.getByRole('button', { name: t('xr.g5.read.reassemble', { n }) });
  await expect(rebuild(0)).toBeDisabled();
  await part(3).press('Enter');
  const roleOf = (unit: string) => page.getByLabel(t('xr.g5.read.role', { unit }));
  await roleOf('A blood count is quick in this example.').selectOption('explanation');
  await expect(part(3)).toHaveAttribute('data-role', 'explanation');
  await part(4).press('Enter');
  await roleOf(t('xr.g5.read.picture')).selectOption('picture:option:B');
  await rebuild(2).click();
  await expect(page.getByText(t('xr.g5.read.saved'))).toBeVisible();
  const roles = [
    { unitId: 'p1-u3', role: 'explanation' },
    { unitId: 'p1-u4', role: 'picture:option:B' },
  ];
  expect(sent).toEqual({ expectedVersion: version, roles });
});

test('a page whose reading is no longer kept says why (Q23)', async ({ page }) => {
  await signedUp(page, 'page-reading-gone');
  const bank = await createBank(page, 'Medicine');
  await importPdf(page, bank.id, fixtures().english);
  const [id = ''] = await heldQuestions(page, bank.id);
  await page.route('**/api/questions/*/page-reading', async (route) => {
    const response = await route.fetch();
    const json = { ...(await response.json()), available: false, pages: [] };
    await route.fulfill({ response, json });
  });
  await page.goto(`/questions/${id}/edit`);
  await page.getByRole('button', { name: t('xr.g5.read.open') }).click();
  await expect(page.getByText(t('xr.g5.read.unavailable'))).toBeVisible();
});

test('the providers screen: AI is optional, whose terms apply, and the provider’s own limits (FR-08-013, FR-22-008)', async ({
  page,
}) => {
  const windows = [{ id: 'week', label: 'Weekly', usedPercent: 42 }];
  await mockReadyProvider(page, { usageLimits: { windows } });
  await signedUp(page, 'limits');
  await page.goto('/settings/providers');
  await expect(page.getByText(t('xr.ai.about'))).toBeVisible();
  await expect(page.getByText(t('ai.disclosure.external'))).toBeVisible();
  await expect(page.getByRole('heading', { name: t('providers.limits') })).toBeVisible();
  await expect(page.getByText('Weekly: 42%', { exact: false })).toBeVisible();
});
