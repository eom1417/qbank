import { Outlet, useLocation, useMatch, useNavigate } from 'react-router';
import {
  BookOpen,
  ChartLine,
  CircleHelp,
  CircleUser,
  FileUp,
  House,
  Library,
  LogOut,
  Settings,
  Wrench,
} from '../../design-system/components/xr/core/icons.js';
import { Menu, type MenuItem } from '../../design-system/components/xr/core/Menu.js';
import { AppShell, type ShellNavItem } from '../../design-system/components/xr/shell/AppShell.js';
import { useSession } from '../../capabilities/identity/session.js';
import { useI18n } from '../../platform/i18n/i18n.js';

/** The five destinations (OD-7), each the place a path belongs to. */
function useDestinations(): ShellNavItem[] {
  const { t } = useI18n();
  return [
    { id: 'home', label: t('xr.nav.home'), icon: House, href: '/' },
    { id: 'study', label: t('xr.nav.study'), icon: BookOpen, href: '/study/history?tab=active' },
    { id: 'library', label: t('xr.nav.library'), icon: Library, href: '/library' },
    { id: 'insights', label: t('xr.nav.insights'), icon: ChartLine, href: '/analytics' },
    { id: 'imports', label: t('xr.nav.imports'), icon: FileUp, href: '/imports' },
  ];
}

const SECTIONS: [RegExp, string][] = [
  [/^\/(study|exam)\b/, 'study'],
  // The question editor belongs to Imports, as in the accepted prototype (`/imports/edit`).
  [/^\/questions\/[^/]+\/edit\b/, 'imports'],
  [/^\/(library|banks|search|questions|sharing)\b/, 'library'],
  [/^\/analytics\b/, 'insights'],
  [/^\/imports\b|^\/banks\/[^/]+\/import\b/, 'imports'],
];

const currentOf = (path: string) =>
  path === '/' ? 'home' : (SECTIONS.find(([test]) => test.test(path))?.[1] ?? '');

function AccountMenu() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { isOperator, mode, signOut } = useSession();
  const go = (path: string) => () => void navigate(path);
  const items: MenuItem[] = [
    { id: 'settings', label: t('xr.settings'), icon: Settings, onSelect: go('/settings') },
    { id: 'help', label: t('xr.help'), icon: CircleHelp, onSelect: go('/help') },
    ...(isOperator
      ? [{ id: 'op', label: t('xr.operator'), icon: Wrench, onSelect: go('/operator') }]
      : []),
    ...(mode === 'accounts'
      ? [{ id: 'out', label: t('xr.signOut'), icon: LogOut, onSelect: () => void signOut() }]
      : []),
  ];
  return (
    <Menu icon={CircleUser} label={t('xr.account')} closeLabel={t('xr.close')} items={items} />
  );
}

/**
 * Pages without the navigation: a running study session (its own bar has the way out), the
 * first-time setup, and the sign-in and sign-up forms (kept mounted while they sign the account
 * in, so the form, not a fresh guard, decides where a new account goes next).
 */
function useFullScreen(): boolean {
  const tutor = useMatch('/study/sessions/:id');
  const exam = useMatch('/exam/sessions/:id');
  const welcome = useMatch('/welcome');
  const signIn = useMatch('/sign-in');
  const signUp = useMatch('/sign-up');
  return Boolean(tutor ?? exam ?? welcome ?? signIn ?? signUp);
}

/**
 * The shell: side navigation, rail or bottom tabs by width, for a signed-in account. Visitors
 * (landing, sign-in) and full-screen pages show the page alone.
 */
export function XrShell() {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const { state } = useSession();
  const full = useFullScreen();
  const items = useDestinations();
  if (full || state.status !== 'signed-in') return <Outlet />;
  return (
    <AppShell
      brand={t('app.name')}
      navLabel={t('xr.nav.main')}
      items={items}
      current={currentOf(pathname)}
      utility={<AccountMenu />}
    >
      <Outlet />
    </AppShell>
  );
}
