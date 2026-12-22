import { Link, NavLink, Outlet } from 'react-router';
import { Button, PageShell, useTheme, type ThemePreference } from '../design-system/index.js';
import { useSession } from '../capabilities/identity/session.js';
import { useI18n } from '../platform/i18n/i18n.js';
import { usesNewExperience } from '../platform/preferences/experience.js';
import { XrRoot } from './xr/XrRoot.js';
import { XrShell } from './xr/XrShell.js';

const NEXT_THEME: Record<ThemePreference, ThemePreference> = {
  system: 'light',
  light: 'dark',
  dark: 'system',
};

/** Language and theme switches: applied at once, and saved to the account when signed in. */
function PreferenceSwitches() {
  const { t, locale, setLocale } = useI18n();
  const { theme, setTheme } = useTheme();
  const { state, updateAccount } = useSession();
  const save = (changes: Parameters<typeof updateAccount>[0]) => {
    if (state.status === 'signed-in') void updateAccount(changes).catch(() => undefined);
  };
  const nextLocale = locale === 'ar' ? 'en' : 'ar';
  const nextTheme = NEXT_THEME[theme];
  return (
    <>
      <Button
        variant="ghost"
        lang={nextLocale}
        onClick={() => (setLocale(nextLocale), save({ locale: nextLocale }))}
      >
        {t('shell.language')}
      </Button>
      <Button variant="ghost" onClick={() => (setTheme(nextTheme), save({ theme: nextTheme }))}>
        {t(`shell.theme.${theme}`)}
      </Button>
    </>
  );
}

/** Navigation; a local install has no sign-in or sign-out, only paired browsers (DEC-31). */
function AccountLinks() {
  const { t } = useI18n();
  const { state, mode, isOperator, signOut } = useSession();
  if (state.status === 'loading' || state.status === 'unreachable' || mode === null) return null;
  if (state.status === 'signed-out') {
    return mode === 'local' ? null : <Link to="/sign-in">{t('shell.nav.signIn')}</Link>;
  }
  return (
    <>
      <NavLink to="/" end>
        {t('shell.nav.library')}
      </NavLink>
      <NavLink to="/search">{t('nav.search')}</NavLink>
      <NavLink to="/analytics">{t('nav.analytics')}</NavLink>
      <NavLink to="/sharing">{t('sharing.title')}</NavLink>
      <NavLink to="/settings">{t('shell.nav.settings')}</NavLink>
      <NavLink to="/help">{t('help.link')}</NavLink>
      {isOperator && <NavLink to="/operator">{t('operator.nav')}</NavLink>}
      {mode === 'accounts' && (
        <Button variant="secondary" onClick={() => void signOut()}>
          {t('shell.signOut')}
        </Button>
      )}
    </>
  );
}

/** The classic shell, until the account moves to the new experience (BE-15). */
function ClassicShell() {
  const { t } = useI18n();
  const brand = (
    <Link className="qb-shell__brand" to="/">
      {t('app.name')}
    </Link>
  );
  const actions = (
    <>
      <AccountLinks />
      <PreferenceSwitches />
      <TryNew />
    </>
  );
  return (
    <PageShell brand={brand} actions={actions}>
      <Outlet />
    </PageShell>
  );
}

/** Offered while the server lets accounts choose the new experience (opt-in). */
function TryNew() {
  const { t } = useI18n();
  const { state, newExperience, updateAccount } = useSession();
  if (state.status !== 'signed-in' || newExperience !== 'opt_in') return null;
  return (
    <Button
      variant="ghost"
      title={t('xr.try.about')}
      onClick={() => void updateAccount({ experience: 'new' })}
    >
      {t('xr.try')}
    </Button>
  );
}

/** The classic shell, or the new experience for accounts that see it (BE-15). */
export function AppShell() {
  const { state, newExperience } = useSession();
  const account = state.status === 'signed-in' ? state.account : null;
  if (!usesNewExperience(newExperience, account)) return <ClassicShell />;
  return (
    <XrRoot>
      <XrShell />
    </XrRoot>
  );
}
