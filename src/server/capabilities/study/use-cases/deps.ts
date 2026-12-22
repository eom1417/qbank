import type { Clock } from '../../../platform/clock.js';
import type { ImportAi } from '../../providers/index.js';
import type { Questions } from '../../questions/index.js';
import type { AccountContact } from '../../identity/index.js';
import type { InviteRepository } from '../adapters/invite-repository.js';
import type { RoundRepository } from '../adapters/round-repository.js';
import type { SessionRepository } from '../adapters/session-repository.js';
import type { StudyToolsRepository } from '../adapters/study-tools-repository.js';

/** What study needs from the rest of the app, each through its public interface. */
export interface StudyDeps {
  sessions: SessionRepository;
  /** The learner's highlights and struck-out options (STU-04, STU-05). */
  tools: StudyToolsRepository;
  questions: Pick<
    Questions,
    | 'studyPool'
    | 'sameAsOf'
    | 'facetsOf'
    | 'classesOf'
    | 'topicNamesOf'
    | 'marksOf'
    | 'setMark'
    | 'addReport'
    | 'ownNotes'
    | 'statusCounts'
    | 'qualityBySource'
    | 'reportedQuestionIds'
    | 'searchQuestions'
    | 'browseKeys'
    | 'browseDetails'
    | 'inferDifficulty'
    | 'studyNoteOf'
    | 'findMedia'
    | 'booksOf'
  >;
  /** Invitations to study an owner's banks (M43, DEC-51). */
  invites: InviteRepository;
  /** Weekly reviews and monthly assessments over an owner's banks (M45–M46, DEC-53). */
  rounds: RoundRepository;
  /** The bank's name; null when it is not that owner's (from the library). */
  bankNameOf(ownerId: string, bankId: string): Promise<string | null>;
  /** E-mail and name of each account found (from identity). */
  contactsOf(ids: readonly string[]): Promise<Map<string, AccountContact>>;
  /** Where a stored picture's file is. */
  pathOf(blobKey: string): string;
  /** Whether the bank is the account's (from the library). */
  ownsBank(ownerId: string, bankId: string): Promise<boolean>;
  /** The account's bank ids (from the library), for figures over the whole library. */
  bankIdsOf(ownerId: string): Promise<string[]>;
  /** The user's own AI, for explanations after the answer (FR-08-005). */
  ai: ImportAi;
  clock: Clock;
  newId: () => string;
  /** The session order's randomness (tests may fix it). */
  random: () => number;
}
