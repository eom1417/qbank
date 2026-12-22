import { createStore } from './store.js';
import {
  SEED_ASSIGNMENTS,
  SEED_BANKS,
  SEED_BOOKS,
  SEED_TAGS,
  type Bank,
  type Book,
  type Tag,
} from './data-library.js';
import {
  SEED_HELD,
  seedJobs,
  type Capability,
  type HeldQuestion,
  type ImportJob,
} from './data-imports.js';
import {
  SEED_INCOMING,
  SEED_INVITES,
  SEED_LINKS,
  SEED_ROUNDS,
  type Incoming,
  type Invitation,
  type Round,
  type ShareLink,
} from './data-sharing.js';
import { seedHistory } from './history.js';
import type { Marks, SessionRecord } from './sessions.js';
import type { SavedEdit } from './content.js';

type Role = 'owner' | 'invitee';
export type ProviderStatus = 'connected' | 'needs-sign-in' | 'error';

export interface AiSettings {
  /** The provider the learner chose; choosing one turns nothing on. */
  provider: string | null;
  providers: { id: string; name: string; status: ProviderStatus }[];
  capabilities: Record<Capability, boolean>;
  /** Simulated explanations, by question id (never real provider output). */
  explanations: Record<string, true>;
}

export interface Goal {
  target: number | null;
  days: number[];
  reminders: string[];
  timeZone: string;
  push: 'default' | 'granted' | 'denied';
  testSent: boolean;
}

export interface Db {
  role: Role;
  /** Also runs the service: sees the operator console (DEC-40). */
  operator: boolean;
  sessions: SessionRecord[];
  marks: Record<string, Marks>;
  banks: Bank[];
  books: Book[];
  tags: Tag[];
  assignments: Record<string, string[]>;
  jobs: ImportJob[];
  held: HeldQuestion[];
  /** Owner corrections to catalogue questions, each saved as a new version. */
  edits: Record<string, SavedEdit>;
  invites: Invitation[];
  links: ShareLink[];
  rounds: Round[];
  incoming: Incoming[];
  goal: Goal;
  ai: AiSettings;
}

const OFF = Object.fromEntries(
  [
    'mapping',
    'reading',
    'correction',
    'organisation',
    'missing-answer',
    'verify',
    'explain',
    'classify',
    'audit',
  ].map((c) => [c, false]),
) as Record<Capability, boolean>;

function seed(): Db {
  const now = Date.now();
  return {
    role: 'owner',
    operator: false,
    sessions: seedHistory(now),
    marks: {
      'sim-cardio-61': { flag: true, fav: false, note: '' },
      'sim-endo-31': {
        flag: true,
        fav: true,
        note: 'Correct sodium slowly: no more than 10 mmol/L in 24 h.',
      },
      'sim-neuro-12': { flag: false, fav: true, note: '' },
    },
    banks: SEED_BANKS,
    books: SEED_BOOKS,
    tags: SEED_TAGS,
    assignments: SEED_ASSIGNMENTS,
    jobs: seedJobs(now),
    held: SEED_HELD,
    edits: {},
    invites: SEED_INVITES,
    links: SEED_LINKS,
    rounds: SEED_ROUNDS,
    incoming: SEED_INCOMING,
    goal: {
      target: 100,
      days: [0, 1, 2, 3, 4],
      reminders: ['19:00'],
      timeZone: 'Asia/Riyadh',
      push: 'default',
      testSent: false,
    },
    ai: {
      provider: null,
      providers: [
        { id: 'sim-a', name: 'Simulated provider A', status: 'connected' },
        { id: 'sim-b', name: 'Simulated provider B', status: 'needs-sign-in' },
        { id: 'sim-c', name: 'Simulated provider C', status: 'error' },
      ],
      capabilities: OFF,
      explanations: {},
    },
  };
}

/** The simulated server's data for this browser. Reset from the prototype controls. */
export const db = createStore<Db>('qbank-xr-sim', 6, seed);
export const useDb = db.use;
export const change = db.change;

/** The provider name for buttons and provenance, when one is chosen and connected. */
export function providerName(ai: AiSettings) {
  const p = ai.providers.find((x) => x.id === ai.provider);
  return p && p.status === 'connected' ? p.name : null;
}
