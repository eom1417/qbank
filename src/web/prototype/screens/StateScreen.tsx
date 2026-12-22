import { Button } from '../../design-system/components/xr/core/Button.js';
import { EmptyState } from '../../design-system/components/xr/core/Data.js';
import {
  Ban,
  CircleHelp,
  KeyRound,
  ServerCrash,
  WifiOff,
  Wrench,
  type LucideIcon,
} from '../../design-system/components/xr/core/icons.js';
import { useL } from '../l10n.js';
import { go } from '../router.js';

export type StateKind =
  'not-found' | 'access-ended' | 'session-expired' | 'offline' | 'unreachable' | 'maintenance';

type Words = [en: string, ar: string];
type Action = 'home' | 'retry' | 'signin';
const ACTIONS: Record<Action, Words> = {
  home: ['Go to Home', 'إلى الرئيسية'],
  retry: ['Try again', 'أعد المحاولة'],
  signin: ['Sign in', 'تسجيل الدخول'],
};

const SPECS: Record<StateKind, { icon: LucideIcon; title: Words; body: Words; action: Action }> = {
  'not-found': {
    icon: CircleHelp,
    title: ['This page does not exist', 'هذه الصفحة غير موجودة'],
    body: ['The link may be old, or the item was removed.', 'ربما الرابط قديم أو حُذف العنصر.'],
    action: 'home',
  },
  'access-ended': {
    icon: Ban,
    title: ['Your access to this bank has ended', 'انتهى وصولك إلى هذا البنك'],
    body: [
      'The owner stopped sharing it. Your own study history stays yours.',
      'أوقف المالك المشاركة. يبقى سجل دراستك لك.',
    ],
    action: 'home',
  },
  'session-expired': {
    icon: KeyRound,
    title: ['You were signed out', 'سُجّل خروجك'],
    body: [
      'Sign in again to continue. Nothing you saved was lost.',
      'سجّل الدخول مجددًا للمتابعة. لم يُفقد شيء حفظته.',
    ],
    action: 'signin',
  },
  offline: {
    icon: WifiOff,
    title: ['You are offline', 'أنت غير متصل'],
    body: [
      'Answers you give now stay on this device and are sent when you reconnect.',
      'تبقى إجاباتك على هذا الجهاز وتُرسل عند عودة الاتصال.',
    ],
    action: 'retry',
  },
  unreachable: {
    icon: ServerCrash,
    title: ['The server cannot be reached', 'تعذر الوصول إلى الخادم'],
    body: [
      'Try again in a moment. Error id: SIM-503 (simulated).',
      'أعد المحاولة بعد قليل. رمز الخطأ: SIM-503 (محاكاة).',
    ],
    action: 'retry',
  },
  maintenance: {
    icon: Wrench,
    title: ['Down for maintenance', 'صيانة مؤقتة'],
    body: ['Back by 02:00. Your sessions are saved.', 'نعود قبل 02:00. جلساتك محفوظة.'],
    action: 'home',
  },
};

/** One sentence and one action for every state outside the normal flow (S-25). */
export function StateScreen({ kind }: { kind: StateKind }) {
  const l = useL();
  const spec = SPECS[kind];
  const say = (words: Words) => l(...words);
  return (
    <main className="proto-state">
      <EmptyState
        icon={spec.icon}
        title={say(spec.title)}
        body={say(spec.body)}
        action={
          <Button
            variant="primary"
            onClick={() => go(spec.action === 'signin' ? '#/sign-in' : '#/')}
          >
            {say(ACTIONS[spec.action])}
          </Button>
        }
      />
    </main>
  );
}

export const STATE_KINDS: readonly StateKind[] = [
  'not-found',
  'access-ended',
  'session-expired',
  'offline',
  'unreachable',
  'maintenance',
];
