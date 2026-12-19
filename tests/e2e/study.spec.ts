import { expect, test } from '@playwright/test';
import { msToNext, throttle } from './next-latency.js';
import { studyableBank, usePdfFixtures } from './support.js';

const fixtures = usePdfFixtures();

test('Tutor: choose, send, see the solution, flag, finish, and read an honest summary (UI-13…15, JY-07)', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await studyableBank(page, 'study', fixtures().english);
  await page.getByRole('link', { name: 'ذاكر' }).click();
  await expect(page.getByRole('heading', { name: 'ابدأ جلسة Tutor' })).toBeVisible();
  await expect(page.getByText('الجاهز هو هذا العدد فقط: 2')).toBeVisible();
  await page.getByRole('button', { name: 'استخدمها كلها' }).click();
  await throttle(page);
  await page.getByRole('button', { name: 'ابدأ' }).click();
  await expect(page.getByText('السؤال 1 من 2')).toBeVisible();
  await expect(page.getByText('الإجابة الصحيحة:')).toHaveCount(0);
  await page.locator('.qb-choice').first().click();
  await page.getByRole('button', { name: 'أرسل إجابتي' }).click();
  await expect(page.getByText('الإجابة الصحيحة:')).toBeVisible();
  await page.getByRole('button', { name: 'علِّمه' }).click();
  await expect(page.getByRole('button', { name: 'أزل العلامة' })).toBeVisible();
  // The next question was read ahead: on a slow connection it shows at once (M34 U3).
  const ms = await msToNext(page, 'السؤال 2 من 2');
  console.log(`tutor: Next shown in ${Math.round(ms)} ms (throttled)`);
  expect(ms).toBeLessThanOrEqual(200);
  // The navigator: the flagged filter counts one, and the review comes before finishing.
  await expect(page.getByRole('button', { name: 'المعلَّمة (1)' })).toBeVisible();
  await page.getByRole('button', { name: 'أنهِ الجلسة' }).click();
  await expect(page.getByText('قبل إنهاء الجلسة')).toBeVisible();
  await expect(page.getByText('بعض الأسئلة بلا إجابة، وستُحسب متروكة.')).toBeVisible();
  await page.getByRole('button', { name: 'العودة إلى السؤال' }).click();
  await expect(page.getByText('قبل إنهاء الجلسة')).toHaveCount(0);
  await page.getByRole('button', { name: 'أنهِ الجلسة' }).click();
  await page.getByRole('button', { name: 'أنهِ الجلسة' }).last().click();
  await page.getByRole('button', { name: 'نعم، أنهِ الآن' }).click();
  await expect(page.getByRole('heading', { name: 'ملخص الجلسة' })).toBeVisible();
  await expect(page.getByText('1 من 2').first()).toBeVisible();
});

test('Tutor tools: strike out and restore an option, highlight words that stay after reload (STU-04, STU-05)', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await studyableBank(page, 'tools', fixtures().english);
  await page.getByRole('link', { name: 'ذاكر' }).click();
  await page.getByRole('button', { name: 'استخدمها كلها' }).click();
  await page.getByRole('button', { name: 'ابدأ' }).click();
  await expect(page.getByText('السؤال 1 من 2')).toBeVisible();
  const strike = page.getByRole('button', { name: /^استبعاد / }).first();
  await strike.click();
  await expect(page.locator('.qb-choice--struck')).toHaveCount(1);
  await expect(page.locator('.qb-choice--struck input')).toBeDisabled();
  await page.reload();
  await expect(page.locator('.qb-choice--struck')).toHaveCount(1);
  await page.getByRole('button', { name: /^استعادة / }).click();
  await expect(page.locator('.qb-choice--struck')).toHaveCount(0);
  const stem = page.locator('[data-text-key="stem"] [data-raw]').first();
  await stem.evaluate((node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    window.getSelection()?.removeAllRanges();
    window.getSelection()?.addRange(range);
  });
  await page.getByRole('button', { name: 'تظليل' }).click();
  await expect
    .poll(() => page.evaluate(() => (CSS.highlights.get('qb-hl')?.size ?? 0) > 0))
    .toBe(true);
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => (CSS.highlights.get('qb-hl')?.size ?? 0) > 0))
    .toBe(true);
});
