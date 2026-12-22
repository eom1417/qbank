/** Synthetic sharing: people invited to banks, governed links, rounds and incoming invitations. */

export type InviteStatus = 'pending' | 'accepted' | 'expired' | 'revoked';
export interface Invitation {
  id: string;
  email: string;
  bankIds: string[];
  /** Book edition years in scope; empty means every book in the banks. */
  years: number[];
  status: InviteStatus;
  sentDaysAgo: number;
}

export type LinkStatus = 'scheduled' | 'active' | 'paused' | 'ended';
type Reveal = 'score' | 'answers' | 'nothing';
export interface ShareLink {
  id: string;
  title: string;
  kind: 'exam' | 'practice';
  bankId: string;
  status: LinkStatus;
  count: number;
  minutes: number | null;
  attempts: number;
  reveal: Reveal;
  askName: boolean;
  closesInDays: number;
  taken: number;
}

type RoundKind = 'weekly-review' | 'weekly-exam' | 'monthly';
export interface RoundMember {
  name: string;
  done: boolean;
  /** Their own consent to compare; shown only as a state, never as a statistic. */
  compares: boolean;
  /** Only present when both sides agreed to compare (DEC-53). */
  score: number | null;
}
export interface Round {
  id: string;
  kind: RoundKind;
  title: string;
  bankId: string;
  count: number;
  minutes: number;
  opensInDays: number;
  closesInDays: number;
  shareFlags: boolean;
  compare: boolean;
  sessionId: string | null;
  members: RoundMember[];
}

export interface Incoming {
  id: string;
  from: string;
  bankId: string;
  status: 'new' | 'accepted' | 'expired';
}

const invite = (
  id: string,
  email: string,
  bankIds: string[],
  status: InviteStatus,
  ago: number,
  years: number[] = [],
): Invitation => ({
  id,
  email,
  bankIds,
  years,
  status,
  sentDaysAgo: ago,
});

export const SEED_INVITES: Invitation[] = [
  invite('inv-1', 'learner.one@example.test', ['cardio'], 'accepted', 9, [2024]),
  invite('inv-2', 'learner.two@example.test', ['cardio', 'medicine'], 'pending', 1),
  invite('inv-3', 'learner.three@example.test', ['medicine'], 'expired', 16),
];

const LINK_BASE = { attempts: 1, askName: true, minutes: null, reveal: 'score' as Reveal };
export const SEED_LINKS: ShareLink[] = [
  {
    ...LINK_BASE,
    id: 'lnk-1',
    title: 'Cardiology mock exam',
    kind: 'exam',
    bankId: 'cardio',
    status: 'active',
    count: 6,
    minutes: 10,
    closesInDays: 5,
    taken: 3,
  },
  {
    ...LINK_BASE,
    id: 'lnk-2',
    title: 'Medicine practice set',
    kind: 'practice',
    bankId: 'medicine',
    status: 'paused',
    count: 3,
    reveal: 'answers',
    attempts: 3,
    closesInDays: 12,
    taken: 7,
  },
  {
    ...LINK_BASE,
    id: 'lnk-3',
    title: 'Last term revision',
    kind: 'exam',
    bankId: 'cardio',
    status: 'ended',
    count: 6,
    closesInDays: -20,
    taken: 11,
  },
];

const member = (name: string, done: boolean, compares: boolean, score: number | null = null) => ({
  name,
  done,
  compares,
  score,
});
export const SEED_ROUNDS: Round[] = [
  {
    id: 'r-week',
    kind: 'weekly-review',
    title: 'Weekly review',
    bankId: 'cardio',
    count: 6,
    minutes: 10,
    opensInDays: 0,
    closesInDays: 3,
    shareFlags: false,
    compare: false,
    sessionId: null,
    members: [member('Simulated member A', true, true), member('Simulated member B', false, false)],
  },
  {
    id: 'r-exam',
    kind: 'weekly-exam',
    title: 'Weekly exam',
    bankId: 'medicine',
    count: 3,
    minutes: 5,
    opensInDays: 2,
    closesInDays: 4,
    shareFlags: false,
    compare: false,
    sessionId: null,
    members: [member('Simulated member A', false, false)],
  },
  {
    id: 'r-month',
    kind: 'monthly',
    title: 'Monthly assessment',
    bankId: 'cardio',
    count: 6,
    minutes: 10,
    opensInDays: 0,
    closesInDays: 6,
    shareFlags: true,
    compare: true,
    sessionId: null,
    members: [
      member('Simulated member A', true, true, 71),
      member('Simulated member B', true, false),
    ],
  },
];

export const SEED_INCOMING: Incoming[] = [
  { id: 'in-1', from: 'Simulated colleague', bankId: 'emergency', status: 'accepted' },
  { id: 'in-2', from: 'Simulated study group', bankId: 'emergency', status: 'new' },
  { id: 'in-3', from: 'Simulated tutor', bankId: 'emergency', status: 'expired' },
];
