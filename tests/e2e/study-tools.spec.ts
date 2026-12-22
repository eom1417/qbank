import { expect, test, type Page } from '@playwright/test';
import { sampleBank, signedUp } from './support-api.js';
import {
  expectTool,
  navigator,
  onPhone,
  openSession,
  pressTool,
  startSession,
} from './support-study.js';
import { questionsText, setChecked, t, x } from './support-text.js';

// Journeys 12 to 18: the workspace tools a learner keeps across reloads, each saved on the
// server: highlights (create, recolour, remove), the private note, flag, favourite, and
// striking out an option (STU-04, STU-05).

/** A Tutor session of three questions, open on its first. */
async function tutorOpen(page: Page, tag: string) {
  await signedUp(page, tag);
  const bank = await sampleBank(page);
  const id = await startSession(page, [bank.id], 'tutor', 3);
  await openSession(page, 'tutor', id);
  return id;
}

/** Selects the stem's first words, as a drag over them does. */
async function selectStemStart(page: Page) {
  await page
    .locator('[data-x-field="stem"]')
    .first()
    .evaluate((field) => {
      const walker = document.createTreeWalker(field, NodeFilter.SHOW_TEXT);
      const node = walker.nextNode() as Text;
      const range = document.createRange();
      range.setStart(node, 0);
      range.setEnd(node, Math.min(12, node.data.length));
      window.getSelection()?.removeAllRanges();
      window.getSelection()?.addRange(range);
    });
}

/** How many ranges are painted in a highlight colour (CSS Custom Highlight API). */
const painted = (page: Page, color: string) =>
  page.evaluate((c) => CSS.highlights.get(`x-hl-${c}`)?.size ?? 0, color);

/** Clicks on the painted highlight, which opens its editor. */
async function clickHighlight(page: Page, color: string) {
  const box = await page.evaluate((c) => {
    const [range] = [...(CSS.highlights.get(`x-hl-${c}`) ?? [])] as Range[];
    const rect = range?.getBoundingClientRect();
    return rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : null;
  }, color);
  if (!box) throw new Error(`no ${color} highlight on screen`);
  await page.mouse.click(box.x, box.y);
}

const swatch = (page: Page, color: string) =>
  page.getByRole('button', { name: x('hl.apply', { color: x(`hl.${color}` as 'hl.yellow') }) });

test('highlights: made, recoloured and removed, each kept across a reload (STU-05)', async ({
  page,
}) => {
  await tutorOpen(page, 'highlight');
  await selectStemStart(page);
  await swatch(page, 'yellow').click();
  await expect.poll(() => painted(page, 'yellow')).toBe(1);
  await page.reload();
  await expect.poll(() => painted(page, 'yellow')).toBe(1);

  await clickHighlight(page, 'yellow');
  await swatch(page, 'green').click();
  await expect.poll(() => painted(page, 'green')).toBe(1);
  await expect.poll(() => painted(page, 'yellow')).toBe(0);
  await page.reload();
  await expect.poll(() => painted(page, 'green')).toBe(1);

  await clickHighlight(page, 'green');
  await page.getByRole('button', { name: x('hl.remove') }).click();
  await expect.poll(() => painted(page, 'green')).toBe(0);
  await page.reload();
  await expect(page.getByRole('group', { name: x('answer.legend') })).toBeVisible();
  await expect.poll(() => painted(page, 'green')).toBe(0);
});

test('the highlight toolbar still appears when the list loads just after a selection (STU-05)', async ({
  page,
}) => {
  await signedUp(page, 'highlight-race');
  const bank = await sampleBank(page);
  const id = await startSession(page, [bank.id], 'tutor', 3);
  // The list is held back until 100 ms after the selection, inside the time it takes to settle.
  let release = () => {};
  const selected = new Promise<void>((resolve) => (release = resolve));
  let answered = 0;
  await page.route(/\/items\/0\/highlights$/, async (route) => {
    await selected;
    await new Promise((resolve) => setTimeout(resolve, 100));
    await route.continue();
    answered += 1;
  });
  await openSession(page, 'tutor', id);
  await selectStemStart(page);
  expect(answered).toBe(0);
  const loaded = page.waitForResponse(/\/items\/0\/highlights$/);
  release();
  await loaded;
  await expect(page.getByRole('toolbar', { name: x('hl.toolbar') })).toBeVisible();
});

test('a private note autosaves and is there after a reload, and in the Notes collection', async ({
  page,
}) => {
  await tutorOpen(page, 'notes');
  await pressTool(page, x('bar.notes'));
  await page.getByLabel(x('notes.label')).fill('Check the T waves again');
  await expect(page.getByText(x('save.saved'))).toBeVisible();
  await page.reload();
  await pressTool(page, onPhone(page) ? x('bar.notes') : x('bar.notesHas'));
  await expect(page.getByLabel(x('notes.label'))).toHaveValue('Check the T waves again');
  await page.goto('/library');
  await expect(page.getByRole('link', { name: `${t('xr.lib.notes')} 1` })).toBeVisible();
});

test('flag and favourite: kept on reload, counted in the navigator, the library and study setup', async ({
  page,
}) => {
  await tutorOpen(page, 'marks');
  const marks = page.getByRole('group', { name: x('bar.marks') });
  await marks.getByRole('button', { name: x('bar.flag') }).click();
  await pressTool(page, x('bar.favorite'));
  await expect(marks.getByRole('button', { name: x('bar.flagged') })).toBeVisible();
  await expectTool(page, x('bar.favorited'));
  await page.reload();
  await expect(marks.getByRole('button', { name: x('bar.flagged') })).toBeVisible();
  await expectTool(page, x('bar.favorited'));
  const filters = (await navigator(page)).getByRole('radiogroup', { name: x('nav.filter') });
  await expect(filters.getByRole('radio', { name: `${x('nav.f.flagged')} 1` })).toBeVisible();

  await page.goto('/library');
  await expect(page.getByRole('link', { name: `${t('xr.lib.flagged')} 1` })).toBeVisible();
  await expect(page.getByRole('link', { name: `${t('xr.lib.favourites')} 1` })).toBeVisible();
  await page.goto('/study');
  await setChecked(page.getByRole('checkbox', { name: 'Medicine' }));
  const summary = page.getByRole('complementary', { name: t('xr.build.summary') });
  await setChecked(page.getByRole('radio', { name: t('xr.build.kind.favourites') }));
  await expect(summary.getByRole('status')).toHaveText(
    t('xr.build.available', { n: questionsText(1) }),
  );
  await setChecked(page.getByRole('radio', { name: t('xr.build.kind.flagged') }));
  await expect(summary.getByRole('status')).toHaveText(
    t('xr.build.available', { n: questionsText(1) }),
  );
  // The flagged ones can be narrowed to the favourites among them.
  await setChecked(page.getByRole('checkbox', { name: t('xr.build.favourites') }));
  await expect(summary.getByRole('status')).toHaveText(
    t('xr.build.available', { n: questionsText(1) }),
  );

  // Unflagged again, the flag is gone from the server too.
  await page.goBack();
  await page.goBack();
  await marks.getByRole('button', { name: x('bar.flagged') }).click();
  await page.reload();
  await expect(marks.getByRole('button', { name: x('bar.flag') })).toBeVisible();
});

test('striking out an option: it cannot be chosen, stays struck after a reload, and comes back', async ({
  page,
}) => {
  await tutorOpen(page, 'eliminate');
  await page.getByRole('button', { name: x('answer.eliminate', { letter: 'B' }) }).click();
  // A struck option says so to a screen reader too, and cannot be chosen.
  const optionB = page.getByRole('radio', { name: x('answer.option', { letter: 'B' }) });
  const struck = `${x('answer.option', { letter: 'B' })}, ${x('answer.eliminated')}`;
  await expect(optionB).toHaveAccessibleName(struck);
  await expect(optionB).toBeDisabled();
  await page.reload();
  await expect(optionB).toHaveAccessibleName(struck);
  await expect(optionB).toBeDisabled();
  await page.getByRole('button', { name: x('answer.restore', { letter: 'B' }) }).click();
  await expect(optionB).toBeEnabled();
  await page.reload();
  await expect(optionB).toBeEnabled();
  await expect(
    page.getByRole('button', { name: x('answer.eliminate', { letter: 'B' }) }),
  ).toBeVisible();
});
