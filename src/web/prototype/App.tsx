import type { ReactNode } from 'react';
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
} from '../design-system/components/xr/core/icons.js';
import { Menu } from '../design-system/components/xr/core/Menu.js';
import { ar } from '../design-system/components/xr/i18n/ar.js';
import { en } from '../design-system/components/xr/i18n/en.js';
import { XrTextProvider } from '../design-system/components/xr/i18n/text.js';
import { AppShell, type ShellNavItem } from '../design-system/components/xr/shell/AppShell.js';
import { useL } from './l10n.js';
import { ProtoChrome } from './ProtoChrome.js';
import { go, useRoute } from './router.js';
import { ROUTES, type ShellRoute } from './routes.js';
import { AuthScreen } from './screens/entry/AuthScreen.js';
import { Landing } from './screens/entry/Landing.js';
import { Welcome } from './screens/entry/Welcome.js';
import { TakeResult } from './screens/entry/TakeResult.js';
import { TakeScreen } from './screens/entry/TakeScreen.js';
import { SessionScreen } from './screens/SessionScreen.js';
import { StateScreen, type StateKind } from './screens/StateScreen.js';
import { useSettings } from './settings.js';
import { useDb, type Db } from './sim/db.js';

function AccountMenu() {
  const l = useL();
  const operator = useDb().operator;
  const items = [
    {
      id: 'settings',
      label: l('Settings', 'الإعدادات'),
      icon: Settings,
      onSelect: () => go('#/settings'),
    },
    {
      id: 'help',
      label: l('Help and shortcuts', 'المساعدة والاختصارات'),
      icon: CircleHelp,
      onSelect: () => go('#/help'),
    },
    ...(operator
      ? [
          {
            id: 'operator',
            label: l('Operator', 'المشغّل'),
            icon: Wrench,
            onSelect: () => go('#/operator'),
          },
        ]
      : []),
    {
      id: 'out',
      label: l('Sign out', 'تسجيل الخروج'),
      icon: LogOut,
      onSelect: () => go('#/landing'),
    },
  ];
  return (
    <Menu
      icon={CircleUser}
      label={l('Account', 'الحساب')}
      closeLabel={l('Close', 'إغلاق')}
      items={items}
    />
  );
}

function useNav(): ShellNavItem[] {
  const l = useL();
  const owner = useDb().role === 'owner';
  const items: ShellNavItem[] = [
    { id: 'home', label: l('Home', 'الرئيسية'), icon: House, href: '#/' },
    { id: 'study', label: l('Study', 'الدراسة'), icon: BookOpen, href: '#/study' },
    { id: 'library', label: l('Library', 'المكتبة'), icon: Library, href: '#/library' },
    { id: 'insights', label: l('Insights', 'الأداء'), icon: ChartLine, href: '#/insights' },
  ];
  if (owner)
    items.push({
      id: 'imports',
      label: l('Imports', 'الاستيراد'),
      icon: FileUp,
      href: '#/imports',
    });
  return items;
}

const mayOpen = (route: ShellRoute, d: Db) =>
  (!route.owner || d.role === 'owner') && (!route.operator || d.operator);

function Shell({ path, params }: { path: string; params: URLSearchParams }) {
  const l = useL();
  const route = ROUTES[path];
  const items = useNav();
  const d = useDb();
  const allowed = route && mayOpen(route, d);
  return (
    <AppShell
      brand="QBank"
      navLabel={l('Main', 'الرئيسي')}
      items={items}
      current={route?.nav ?? ''}
      utility={<AccountMenu />}
    >
      {allowed ? route.render(params) : <StateScreen kind={route ? 'access-ended' : 'not-found'} />}
    </AppShell>
  );
}

const BARE = ['/session', '/state', '/t', '/t/result', '/landing', '/sign-in', '/welcome'];

/** Pages shown without the app shell: the study workspace and full-page states. */
function Bare({ path, params }: { path: string; params: URLSearchParams }): ReactNode {
  if (path === '/session') return <SessionScreen params={params} />;
  if (path === '/landing') return <Landing />;
  if (path === '/sign-in') return <AuthScreen params={params} />;
  if (path === '/welcome') return <Welcome />;
  if (path === '/t') return <TakeScreen params={params} />;
  if (path === '/t/result') return <TakeResult params={params} />;
  return <StateScreen kind={(params.get('kind') ?? 'not-found') as StateKind} />;
}

/** The prototype: the labelled strip above either the app shell or a full-page view. */
export function App() {
  const { settings } = useSettings();
  const route = useRoute();
  const bare = BARE.includes(route.path);
  return (
    <XrTextProvider messages={settings.lang === 'ar' ? ar : en}>
      <div className="proto-frame">
        <ProtoChrome />
        <div className="proto-view">
          {bare ? (
            <Bare path={route.path} params={route.params} />
          ) : (
            <Shell path={route.path} params={route.params} />
          )}
        </div>
      </div>
    </XrTextProvider>
  );
}
