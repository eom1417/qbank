import type { FastifyInstance } from 'fastify';
import { SavedStudyNote } from '../../../contracts/questions.js';
import type { Clock } from '../../platform/clock.js';
import type { Db } from '../../platform/db/index.js';
import type { Actor, RequireActor } from '../identity/index.js';
import { registerQuestionRoutes } from './http/routes.js';
import { registerEditRoutes } from './http/edit-routes.js';
import { registerNoteRoutes } from './http/note-routes.js';
import { registerReviewRoutes } from './http/review-routes.js';
import { registerDuplicateRoutes } from './http/duplicate-routes.js';
import { registerMarkRoutes } from './http/mark-routes.js';
import { createPairRepository } from './adapters/pair-repository.js';
import { createInsights } from './adapters/insights.js';
import { createPortability, type RestoredQuestion } from './adapters/portability.js';
import { searchQuestions, type SearchFilter } from './adapters/search.js';
import { createBrowse } from './adapters/browse.js';
import { placedPicturesById } from './adapters/placed-pictures.js';
import { booksOf } from './adapters/library-choices.js';
import {
  createMarkRepository,
  sameAsOf,
  studyPool,
  type PoolFilter,
} from './adapters/study-pool.js';
import { facetsOn } from './adapters/study-facets.js';
import { detectDuplicates } from './use-cases/duplicates.js';
import type { ImportedQuestion } from './domain/imported.js';
export { copyKeyOf } from './domain/similarity.js';
import type { Place } from './adapters/question-writes.js';
import { createNoteRepository, type NoteRepository } from './adapters/note-repository.js';
import { toNote } from './use-cases/notes.js';
import { createReportRepository } from './adapters/report-repository.js';
import { createReviewRepository } from './adapters/review-repository.js';
import { newId } from '../../platform/ids.js';
import { createMediaRepository } from './adapters/media-repository.js';
import { createQuestionRepository } from './adapters/question-repository.js';
import { setAsideUnread } from './adapters/reread-aside.js';
import type { ChapterNames } from './domain/classify.js';
import { inferredDifficulty } from './domain/difficulty.js';
import { aiAdditions } from './use-cases/ai-additions.js';
import { setInferredDifficulty } from './adapters/insights.js';
import { saveImportExtras, type EnsureTags, type ImportExtras } from './adapters/import-extras.js';
import type { EnsureClassification } from './use-cases/ai-additions.js';
import { placeMedia, type PicturePlace } from './adapters/media-placement.js';
import { editQuestion } from './use-cases/edit.js';
import type { EditQuestionRequest } from '../../../contracts/questions.js';

export type { PoolQuestion, QuestionStatus } from './adapters/study-pool.js';
export type { RestoredQuestion } from './adapters/portability.js';
export type { TriageChange } from './domain/triaged.js';
export type { QuestionRow } from './adapters/question-repository.js';
export type { ImportExtras } from './adapters/import-extras.js';
export {
  occurrencesOf,
  type ImportedMedia,
  type ImportedQuestion,
  type MediaPlacement,
  type PictureMark,
  type ReviewReason,
} from './domain/imported.js';

/** A re-assembled question (Q26): the edit, the caller's writes and the pictures' new places. */
interface Reassembly {
  actor: Actor;
  id: string;
  edit: EditQuestionRequest;
  places: readonly PicturePlace[];
  /** The caller's writes (the units' roles) on the same transaction. */
  alongside(within: Db): Promise<void>;
}

/** Questions with their answer keys, provenance and pictures (M4, M5; review and study follow). */
interface QuestionsSettings {
  db: Db;
  clock: Clock;
  requireActor: RequireActor;
  /** The bank's chapters and topics, from the library, to suggest a place (FR-08-002). */
  chaptersOf(ownerId: string, bankId: string): Promise<readonly ChapterNames[]>;
  /** The account's tags, from the library, to suggest tags (FR-11-004). */
  tagsOf(ownerId: string): Promise<readonly { id: string; name: string }[]>;
  /** Whether the bank is the account's, from the library (review lists are per bank). */
  ownsBank(ownerId: string, bankId: string): Promise<boolean>;
  /** Removes a stored picture's file when its question is deleted for good. */
  deleteBlob(key: string): Promise<void>;
  /** The account's tags by name, created when missing (library; import tags, Q67). */
  ensureTags: EnsureTags;
  /** A classifier's classifications, created when missing with level and parent (M51). */
  ensureClassification: EnsureClassification;
}

/** The repositories and lookups every questions use case receives. */
function questionDeps(settings: QuestionsSettings) {
  return {
    questions: createQuestionRepository(settings.db, newId, settings),
    media: createMediaRepository(settings.db, newId),
    clock: settings.clock,
    review: createReviewRepository(settings.db),
    notes: createNoteRepository(settings.db),
    reports: createReportRepository(settings.db),
    pairs: createPairRepository(settings.db, newId),
    newId,
    deleteBlob: settings.deleteBlob,
    ownsBank: settings.ownsBank,
    chaptersOf: settings.chaptersOf,
    tagsOf: settings.tagsOf,
    ensureTags: settings.ensureTags,
    ensureClassification: settings.ensureClassification,
    db: settings.db,
  };
}

type Deps = ReturnType<typeof questionDeps>;

/** An account's own notes on one question as the contract shows them; never anyone else's. */
const ownNotes = (notes: NoteRepository) => ({
  list: async (ownerId: string, questionId: string) =>
    (await notes.notesOf(ownerId, questionId)).map(toNote),
  add: notes.addNote,
  change: notes.changeNote,
  remove: notes.deleteNote,
});

/** What a learner keeps on the questions they study: marks, reports and their own notes. */
function learnerTools(db: Db) {
  return {
    marksOf: createMarkRepository(db).marksOf,
    setMark: createMarkRepository(db).setMark,
    addReport: createReportRepository(db).addReport,
    /** Each account's own private notes on a question it studies (FR-09-009, BE-1). */
    ownNotes: ownNotes(createNoteRepository(db)),
  };
}

/** What study, analytics and portability read and write through (M9–M13). */
function sharedInterface(settings: QuestionsSettings, deps: Deps) {
  const portability = createPortability(settings.db, newId);
  return {
    /** The owner's eligible questions in a study scope, ready to snapshot (M9). */
    studyPool: (ownerId: string, filter: PoolFilter) => studyPool(settings.db, ownerId, filter),
    sameAsOf: (ownerId: string, ids: readonly string[]) => sameAsOf(settings.db, ownerId, ids),
    facetsOf: facetsOn(settings.db),
    /** The question books of these banks, with their years (M42, M43). */
    booksOf: (ownerId: string, bankIds: readonly string[]) =>
      booksOf(settings.db, ownerId, bankIds),
    /** Pictures of these questions by placement, with their shared cases (M34). */
    placedPicturesOf: (ownerId: string, questionIds: readonly string[]) =>
      placedPicturesById(settings.db, ownerId, questionIds),
    ...createInsights(settings.db),
    questionsOfBank: portability.questionsOfBank,
    extrasOf: portability.extrasOf,
    bankFootprint: portability.bankFootprint,
    /** Restored questions, then the duplicates they bring into the bank (FR-18-005). */
    restoreQuestions: async (
      owner: { ownerId: string; bankId: string; now: Date },
      questions: readonly RestoredQuestion[],
    ) => {
      const added = await portability.restoreQuestions(owner, questions);
      await detectDuplicates(deps, owner, added, owner.now);
      return added.length;
    },
    /** Results set the difficulty, unless the owner set it by hand (FR-11-005). */
    inferDifficulty: async (
      ownerId: string,
      questionId: string,
      correct: number,
      total: number,
    ) => {
      const value = inferredDifficulty(correct, total);
      if (value !== null) await setInferredDifficulty(settings.db, ownerId, questionId, value);
    },
    /** The AI's study note on one of the owner's questions, as it is now (DEC-34). */
    studyNoteOf: async (ownerId: string, questionId: string) => {
      const row = await deps.questions.findQuestion(ownerId, questionId);
      const note = SavedStudyNote.safeParse(row?.study_note);
      return note.success ? note.data : null;
    },
    /** The owner's questions by words and filters (FR-17-001, UI-22). */
    searchQuestions: (ownerId: string, filter: SearchFilter) =>
      searchQuestions(settings.db, ownerId, filter),
  };
}

/** What an import writes: its questions with their duplicates, set-asides, cases and tags. */
function importWrites(settings: QuestionsSettings, deps: ReturnType<typeof questionDeps>) {
  /** An import's questions, then the duplicates they bring into the bank (M8.1); every id written. */
  const saveImported = async (place: Place, questions: readonly ImportedQuestion[], now: Date) => {
    const { inserted, written } = await deps.questions.saveImported(place, questions, now);
    await detectDuplicates(deps, place, inserted, now);
    return written;
  };
  return {
    saveImported,
    /** After "Read the book again" (M50): sets aside the untouched questions it no longer found. */
    setAsideUnread: (
      place: Place,
      read: { found: readonly string[]; pages: readonly number[] },
      now: Date,
    ) => setAsideUnread(settings.db, place, read, now),
    /** A pipeline import's shared cases and exam/year tags on its saved questions (M34). */
    saveImportExtras: (
      place: Place,
      questions: readonly ImportedQuestion[],
      extras: ImportExtras,
    ) =>
      saveImportExtras(
        { db: settings.db, newId, ensureTags: settings.ensureTags },
        place,
        questions,
        extras,
      ),
  };
}

export function createQuestions(settings: QuestionsSettings) {
  const deps = questionDeps(settings);
  const marks = createMarkRepository(settings.db);
  return {
    ...deps.questions,
    ...aiAdditions(deps),
    ...importWrites(settings, deps),
    ...sharedInterface(settings, deps),
    /** The question browser's matches, then one page's details (S-07). */
    ...createBrowse(settings.db),
    ...learnerTools(settings.db),
    ...deps.media,
    /**
     * The review editor's re-assembly (Q26) as one change: the owner's edit as a new version, the
     * caller's own writes in the same transaction, then the question's pictures moved to these
     * places. When any step fails, nothing of it is kept.
     */
    reassembleQuestion: (change: Reassembly) =>
      settings.db.transaction().execute(async (trx) => {
        const within = questionDeps({ ...settings, db: trx });
        const saved = await editQuestion(within, change.actor, change.id, change.edit);
        await change.alongside(trx);
        await placeMedia(trx, change.actor.accountId, change.id, change.places);
        return saved;
      }),
    register: (app: FastifyInstance) => {
      registerQuestionRoutes(app, deps, settings.requireActor);
      registerReviewRoutes(app, deps, settings.requireActor);
      registerEditRoutes(app, deps, settings.requireActor);
      registerNoteRoutes(app, deps, settings.requireActor);
      registerDuplicateRoutes(app, deps, settings.requireActor);
      registerMarkRoutes(app, { ...deps, marks }, settings.requireActor);
    },
  };
}

export type Questions = ReturnType<typeof createQuestions>;
