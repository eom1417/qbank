import { randomInt } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { Clock } from '../../platform/clock.js';
import type { Db } from '../../platform/db/index.js';
import { newId } from '../../platform/ids.js';
import type { RequireActor } from '../identity/index.js';
import type { ImportAi } from '../providers/index.js';
import { createInviteRepository } from './adapters/invite-repository.js';
import { createRoundRepository } from './adapters/round-repository.js';
import { answeredBetween, createSessionRepository } from './adapters/session-repository.js';
import { createStudyToolsRepository } from './adapters/study-tools-repository.js';
import { voidOpenItems } from './adapters/voiding.js';
import { registerStudyRoutes } from './http/routes.js';
import { resultsReport } from './use-cases/report.js';
import type { StudyDeps } from './use-cases/deps.js';

interface StudySettings {
  db: Db;
  clock: Clock;
  requireActor: RequireActor;
  questions: StudyDeps['questions'];
  ownsBank(ownerId: string, bankId: string): Promise<boolean>;
  bankIdsOf(ownerId: string): Promise<string[]>;
  bankNameOf: StudyDeps['bankNameOf'];
  contactsOf: StudyDeps['contactsOf'];
  pathOf(blobKey: string): string;
  ai: ImportAi;
  /** The order of a session's questions; tests may fix it. */
  random?: () => number;
}

/** A uniform number in [0, 1) from the system's secure source. */
const secureRandom = () => randomInt(0, 2 ** 32) / 2 ** 32;

/** Study sessions (M9 Tutor; M10 exams build on the same sessions and snapshots). */
export function createStudy(settings: StudySettings) {
  const deps = {
    sessions: createSessionRepository(settings.db),
    tools: createStudyToolsRepository(settings.db),
    invites: createInviteRepository(settings.db),
    rounds: createRoundRepository(settings.db),
    questions: settings.questions,
    ownsBank: settings.ownsBank,
    bankIdsOf: settings.bankIdsOf,
    bankNameOf: settings.bankNameOf,
    contactsOf: settings.contactsOf,
    pathOf: settings.pathOf,
    ai: settings.ai,
    clock: settings.clock,
    newId,
    random: settings.random ?? secureRandom,
  };
  return {
    /** The sessions that asked these questions, before deleting them (FR-19-005). */
    sessionsTouching: deps.sessions.sessionsTouching,
    /** How many questions the account answered in [from, to) (M44 weekly goal). */
    answeredBetween: (ownerId: string, from: Date, to: Date, bankIds?: readonly string[]) =>
      answeredBetween(settings.db, ownerId, { from, to, bankIds }),
    /** Removes these questions' answers from every session (DEC-20 assumed). */
    forgetQuestions: deps.sessions.forgetQuestions,
    /**
     * D4 (CNT-01): voids these withdrawn questions' unanswered items in unfinished sessions; for
     * the containment batch (WP04-T03), which is not built yet.
     */
    voidWithdrawn: (questionIds: readonly string[], reason: string) =>
      voidOpenItems(settings.db, questionIds, reason, settings.clock.now()),
    /** A readable results report for personal use (FR-18-002, FR-16-011). */
    resultsReport: (
      ownerId: string,
      filter: { bankId?: string | undefined; from: Date; to: Date },
    ) => resultsReport(deps, ownerId, filter),
    register: (app: FastifyInstance) => registerStudyRoutes(app, deps, settings.requireActor),
  };
}
