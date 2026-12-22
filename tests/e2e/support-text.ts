import { type Locator } from '@playwright/test';
import { ar as xrAr } from '../../src/web/design-system/components/xr/i18n/ar.js';
import { en as xrEn, type XrKey } from '../../src/web/design-system/components/xr/i18n/en.js';
import { ar } from '../../src/web/platform/i18n/catalog-ar.js';
import { en, type MessageKey } from '../../src/web/platform/i18n/catalog-en.js';
import { fill } from '../../src/web/platform/i18n/fill.js';

// The words on screen, read from the app's own catalogs: a test names a control by its key, so
// a reworded label changes the catalog only. Arabic is the default (the suite's browser is ar-SA).

type Vars = Record<string, string | number>;

/** An app string in Arabic, `{name}` values filled in. */
export const t = (key: MessageKey, vars: Vars = {}) => fill(ar[key], vars);

/** "3 questions" in Arabic, the noun inflected as the language counts. */
export const questionsText = (n: number) =>
  t(`xr.count.questions.${new Intl.PluralRules('ar').select(n)}` as MessageKey, { n });

/** A percent on screen, whatever direction mark the language puts before its sign. */
export const percent = (n: number | string) => new RegExp(`(^|\\D)(${n})\\u200e?%`);

/** The same string in English. */
export const tEn = (key: MessageKey, vars: Vars = {}) => fill(en[key], vars);

/** A study-workspace string (design system) in Arabic. */
export const x = (key: XrKey, vars: Vars = {}) => fill(xrAr[key], vars);

/** The same workspace string in English. */
export const xEn = (key: XrKey, vars: Vars = {}) => fill(xrEn[key], vars);

/**
 * Ticks or unticks a design-system checkbox, switch or radio: its native input sits under the
 * drawn mark, so the click lands on the label as a person's does.
 */
export async function setChecked(control: Locator, checked = true) {
  // Clear of a phone's fixed bars, as a learner scrolls it, since a forced click looks at nothing.
  await control.evaluate((input) => input.scrollIntoView({ block: 'center' }));
  await control.setChecked(checked, { force: true });
}
