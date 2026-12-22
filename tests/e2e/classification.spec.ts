import { expect, test, type Page } from '@playwright/test';
import { sampleBank, signedUp } from './support-api.js';
import { setChecked, t } from './support-text.js';
import { dialogOf } from './support.js';

// Journey 8: the owner's own tree of systems, categories and subtopics; questions put in it in
// bulk; renamed, merged and deleted without ever touching a question (M42, M51, FR-05).

type Level = 'system' | 'category' | 'subtopic';

async function create(page: Page, name: string, level: Level, parent?: string) {
  await page.getByRole('button', { name: t('xr.class.new') }).click();
  const dialog = dialogOf(page, t('xr.class.new'));
  await dialog.getByLabel(t('xr.class.name'), { exact: true }).fill(name);
  await dialog.getByLabel(t('xr.class.level'), { exact: true }).selectOption(level);
  if (parent)
    await dialog.getByLabel(t('xr.class.parent'), { exact: true }).selectOption({ label: parent });
  await dialog.getByRole('button', { name: t('xr.class.create') }).click();
  await expect(node(page, name)).toBeVisible();
}

/** The tree's entry of this name; its count of questions follows the name. */
const node = (page: Page, name: string) =>
  page
    .getByRole('list', { name: t('xr.class.tree') })
    .getByRole('button', { name: new RegExp(`^${name}\\s*\\d*$`) });

const count = (page: Page) => page.getByRole('main').getByRole('status').first();

test('a tree is built, questions are put in it together, and it filters them (M51)', async ({
  page,
}) => {
  await signedUp(page, 'classes');
  await sampleBank(page);
  await page.goto('/library/classification');
  await expect(page.getByText(t('xr.class.empty'), { exact: true })).toBeVisible();
  await create(page, 'Heart', 'system');
  await create(page, 'Valves', 'category', 'Heart');

  await page.goto('/library/questions?collection=unclassified');
  await expect(count(page)).toHaveText(t('xr.qb.count', { n: 10 }));
  const table = page.getByRole('table', { name: t('xr.qb.title') });
  // The first box of the table chooses all; these are the first two questions.
  const boxes = table.locator('tbody').getByRole('checkbox');
  await setChecked(boxes.nth(0));
  await setChecked(boxes.nth(1));
  await page.getByLabel(t('xr.qb.addToClass')).selectOption({ label: 'Valves' });
  await page.getByRole('button', { name: t('xr.qb.add'), exact: true }).click();
  await expect(page.getByText(t('xr.qb.added', { n: 2 }))).toBeVisible();
  await page.goto('/library/questions?collection=unclassified');
  await expect(count(page)).toHaveText(t('xr.qb.count', { n: 8 }));

  await page.goto('/library/classification');
  await expect(node(page, 'Valves')).toContainText('2');
  await node(page, 'Valves').click();
  await page.getByRole('button', { name: t('xr.class.show') }).click();
  await expect(count(page)).toHaveText(t('xr.qb.count', { n: 2 }));
});

test('renamed, an alias, a loop refused, merged and deleted: the questions all stay (M51)', async ({
  page,
}) => {
  await signedUp(page, 'classes-edit');
  await sampleBank(page);
  await page.goto('/library/classification');
  await create(page, 'Hart', 'system');
  await create(page, 'Valves', 'category', 'Hart');
  await create(page, 'Cardio', 'system');

  await node(page, 'Hart').click();
  const detail = page.getByRole('complementary');
  await detail.getByLabel(t('xr.class.name'), { exact: true }).fill('Heart');
  await detail.getByRole('button', { name: t('xr.class.rename') }).click();
  await expect(node(page, 'Heart')).toBeVisible();
  await detail.getByLabel(t('xr.class.alias.field')).fill('Cor');
  await detail.getByRole('button', { name: t('xr.class.alias.add'), exact: true }).click();
  await expect(detail.getByText('Cor', { exact: true })).toBeVisible();
  // Its own child cannot be its parent.
  await detail.getByLabel(t('xr.class.parent.field')).selectOption({ label: 'Valves' });
  await detail.getByRole('button', { name: t('xr.class.parent.add') }).click();
  await expect(detail.getByText(t('xr.class.cycle'))).toBeVisible();

  await node(page, 'Cardio').click();
  await detail.getByRole('button', { name: t('xr.class.merge.open') }).click();
  const merge = dialogOf(page, t('xr.class.merge.title', { name: 'Cardio' }));
  await merge
    .getByLabel(t('xr.class.merge.into'), { exact: true })
    .selectOption({ label: 'Heart' });
  await merge.getByRole('button', { name: t('xr.class.merge'), exact: true }).click();
  await expect(node(page, 'Cardio')).toHaveCount(0);
  await node(page, 'Heart').click();
  await expect(detail.getByText('Cardio', { exact: true })).toBeVisible();

  await node(page, 'Valves').click();
  await detail.getByRole('button', { name: t('xr.class.delete.open') }).click();
  const remove = dialogOf(page, t('xr.class.delete.title', { name: 'Valves' }));
  await remove.getByRole('button', { name: t('xr.class.delete'), exact: true }).click();
  await expect(node(page, 'Valves')).toHaveCount(0);
  await page.goto('/library/questions');
  await expect(count(page)).toHaveText(t('xr.qb.count', { n: 10 }));
});
