import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useNavigate } from 'react-router';
import { ar } from '../../design-system/components/xr/i18n/ar.js';
import { en } from '../../design-system/components/xr/i18n/en.js';
import { XrTextProvider } from '../../design-system/components/xr/i18n/text.js';
import type { ReadingPrefs } from '../../design-system/components/xr/study/StudyDialogs.js';
import '../../design-system/tokens/xr/assets.js';
import { useSession } from '../../capabilities/identity/session.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { changesOf, readingPrefsOf, useXrDocument } from './prefs.js';

/** The in-app path a plain left click on a same-site link goes to; null for anything else. */
const plainClick = (event: MouseEvent) =>
  !event.defaultPrevented &&
  event.button === 0 &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.shiftKey;

function inAppPath(event: MouseEvent): string | null {
  const target = event.target instanceof Element ? event.target : null;
  const link = target?.closest('a[href]');
  if (!(link instanceof HTMLAnchorElement) || !plainClick(event) || link.target) return null;
  const url = new URL(link.href);
  return url.origin === window.location.origin ? url.pathname + url.search + url.hash : null;
}

/**
 * Links in the new experience's components are plain anchors (they know nothing of the router);
 * a click on one inside the app moves within the app instead of reloading the page.
 */
function useInAppLinks() {
  const navigate = useNavigate();
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const path = inAppPath(event);
      if (path === null) return;
      event.preventDefault();
      void navigate(path);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [navigate]);
}

type Prefs = ReturnType<typeof usePrefsState>;
const PrefsContext = createContext<Prefs | null>(null);

/** The reading preferences, shown at once and saved to the account (BE-2). */
function usePrefsState() {
  const { state, updateAccount } = useSession();
  const account = state.status === 'signed-in' ? state.account : null;
  const saved = useMemo(() => readingPrefsOf(account), [account]);
  const [shown, setShown] = useState<ReadingPrefs | null>(null);
  const prefs = shown ?? saved;
  const change = useCallback(
    (next: ReadingPrefs) => {
      setShown(next);
      const changes = changesOf(saved, next);
      if (changes) void updateAccount(changes).catch(() => undefined);
    },
    [saved, updateAccount],
  );
  return { prefs, change };
}

/** The new experience's frame: its tokens on <html>, its text catalogue, in-app links. */
export function XrRoot({ children }: { children: ReactNode }) {
  const { locale, arabicFace } = useI18n();
  const prefs = usePrefsState();
  useXrDocument(prefs.prefs, arabicFace);
  useInAppLinks();
  return (
    <PrefsContext.Provider value={prefs}>
      <XrTextProvider messages={locale === 'ar' ? ar : en}>{children}</XrTextProvider>
    </PrefsContext.Provider>
  );
}

/** The reading preferences inside the new experience: shown at once, saved to the account. */
export function useReadingPrefs(): Prefs {
  const value = useContext(PrefsContext);
  if (!value) throw new Error('useReadingPrefs outside XrRoot');
  return value;
}
