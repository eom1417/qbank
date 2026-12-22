/**
 * The account's reading preferences as the new experience applies them: appearance (the
 * account's skin; the retired "native" skin shows as Clinic without changing what is saved),
 * light or dark (system resolved here), and the reading text size step (BE-2).
 */
import { useEffect } from 'react';
import type { AccountResponse, UpdateAccountRequest } from '../../../contracts/identity.js';
import type { ReadingPrefs } from '../../design-system/components/xr/study/StudyDialogs.js';
import type { ArabicFace } from '../../platform/i18n/i18n.js';

const APPEARANCES = ['clinic', 'calm', 'warm'] as const;
type Appearance = (typeof APPEARANCES)[number];

const isAppearance = (skin: string): skin is Appearance =>
  (APPEARANCES as readonly string[]).includes(skin);

const systemDark = () => matchMedia('(prefers-color-scheme: dark)').matches;

const resolved = (theme: 'system' | 'light' | 'dark') =>
  theme === 'system' ? (systemDark() ? 'dark' : 'light') : theme;

export function readingPrefsOf(account: AccountResponse | null): ReadingPrefs {
  const p = account?.preferences ?? { skin: 'clinic', theme: 'system' as const, readingStep: 3 };
  return {
    appearance: isAppearance(p.skin) ? p.skin : 'clinic',
    theme: resolved(p.theme),
    step: p.readingStep,
  };
}

/** Only what changed is saved, so an untouched "system" theme or "native" skin stays as it is. */
export function changesOf(before: ReadingPrefs, after: ReadingPrefs): UpdateAccountRequest | null {
  const changes: UpdateAccountRequest = {};
  if (after.appearance !== before.appearance) changes.skin = after.appearance;
  if (after.theme !== before.theme) changes.theme = after.theme;
  if (after.step !== before.step) changes.readingStep = after.step;
  return Object.keys(changes).length ? changes : null;
}

/** Puts the preferences on <html>, where every new-experience token reads them. */
export function useXrDocument(prefs: ReadingPrefs, arabicFace: ArabicFace) {
  useEffect(() => {
    const html = document.documentElement;
    const values: [string, string][] = [
      ['data-x-root', ''],
      ['data-x-appearance', prefs.appearance],
      ['data-x-theme', prefs.theme],
      ['data-x-step', String(prefs.step)],
      ['data-x-arabic', arabicFace],
    ];
    for (const [name, value] of values) html.setAttribute(name, value);
    return () => values.forEach(([name]) => html.removeAttribute(name));
  }, [prefs.appearance, prefs.theme, prefs.step, arabicFace]);
}
