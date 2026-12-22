import { change, db, type Db } from './db.js';
import { SAMPLE } from './data-sample.js';
import {
  STAGES,
  type HeldQuestion,
  type ImportJob,
  type JobStatus,
  type Stage,
} from './data-imports.js';

/** Each stage after reading takes this many "pages" worth of time in the simulation. */
const STAGE_PAGES = 6;

export interface JobView {
  status: JobStatus;
  stage: Stage | null;
  pagesDone: number;
  found: number;
  held: number;
}

/** A job's state at `now`, computed from when it started (no client-only progress). */
export function jobView(job: ImportJob, now: number): JobView {
  if (job.status !== 'running') {
    const stage =
      job.status === 'done' || job.status === 'partial'
        ? null
        : job.status === 'failed'
          ? 'read'
          : 'map';
    return {
      status: job.status,
      stage,
      pagesDone: job.pagesAtStart,
      found: job.found,
      held: job.held,
    };
  }
  const pages = job.pagesAtStart + (now - job.startedAt) / 1000 / job.secondsPerPage;
  if (pages < job.pagesTotal)
    return { status: 'running', stage: 'read', pagesDone: Math.floor(pages), found: 0, held: 0 };
  const after = Math.floor((pages - job.pagesTotal) / STAGE_PAGES);
  // Past the last stage the job stays on "save" until the server settles it (settleJobs).
  const stage = STAGES[2 + after] ?? 'save';
  const found = after >= 1 ? SAMPLE.length : 0;
  return { status: 'running', stage, pagesDone: job.pagesTotal, found, held: 0 };
}

const isDue = (job: ImportJob, now: number) =>
  job.status === 'running' &&
  job.pagesAtStart + (now - job.startedAt) / 1000 / job.secondsPerPage >=
    job.pagesTotal + STAGE_PAGES * (STAGES.length - 2);

/** Each job's held count follows its questions; nothing held any more means it is complete. */
export function syncHeld(d: Db): Db {
  const jobs = d.jobs.map((j): ImportJob => {
    const own = d.held.filter((h) => h.jobId === j.id);
    if (own.length === 0) return j;
    const held = own.filter((h) => h.status === 'held').length;
    return { ...j, held, status: held ? 'partial' : 'done' };
  });
  return { ...d, jobs };
}

/** Saves a finished import: its book, the ready questions and those held for review. */
function finishJob(d: Db, job: ImportJob): Db {
  const bookId = `bk-${job.id}`;
  const questions = SAMPLE.map((q, i): HeldQuestion => {
    const status = q.reasons.length ? 'held' : 'ready';
    const book = `${job.bookTitle} (${job.editionYear})`;
    return {
      ...q,
      id: `h-${job.id}-${i}`,
      jobId: job.id,
      bankId: job.bankId,
      bookId,
      book,
      status,
      version: 1,
    };
  });
  const book = {
    id: bookId,
    bankId: job.bankId,
    title: job.bookTitle,
    editionYear: job.editionYear,
    pages: job.pagesTotal,
    importedDaysAgo: 0,
    originalDeleted: false,
  };
  const done = { ...job, found: SAMPLE.length, pagesAtStart: job.pagesTotal, endedDaysAgo: 0 };
  return syncHeld({
    ...d,
    books: [...d.books, book],
    held: [...d.held, ...questions],
    jobs: d.jobs.map((j) => (j.id === job.id ? done : j)),
  });
}

/** What the server does in the background: jobs that reached the end are saved. */
export function settleJobs(now: number) {
  const due = db.get().jobs.filter((j) => isDue(j, now));
  if (due.length) change((d) => due.reduce(finishJob, d));
}

export const isActive = (v: JobView) =>
  v.status === 'running' || v.status === 'waiting' || v.status === 'paused';

export interface NewImport {
  file: string;
  bankId: string;
  bookTitle: string;
  editionYear: number;
  pages: number;
  capabilities: string[];
}

export function startImport(spec: NewImport): string {
  const id = `j-${Date.now().toString(36)}${Math.floor(Math.random() * 100)}`;
  const job: ImportJob = {
    id,
    file: spec.file,
    bankId: spec.bankId,
    bookTitle: spec.bookTitle,
    editionYear: spec.editionYear,
    status: 'running',
    startedAt: Date.now(),
    pagesTotal: spec.pages,
    pagesAtStart: 0,
    found: 0,
    held: 0,
    capabilities: spec.capabilities,
    note: null,
    ahead: 0,
    endedDaysAgo: null,
    secondsPerPage: 0.3,
  };
  change((d) => ({ ...d, jobs: [job, ...d.jobs] }));
  return id;
}

/** Retry with the same file and settings; reading starts again from the first page. */
export const retryJob = (id: string) =>
  change((d) => ({
    ...d,
    jobs: d.jobs.map((j) =>
      j.id === id
        ? {
            ...j,
            status: 'running',
            startedAt: Date.now(),
            pagesAtStart: 0,
            note: null,
            secondsPerPage: 0.3,
          }
        : j,
    ),
  }));

export const cancelJob = (id: string) =>
  change((d) => ({
    ...d,
    jobs: d.jobs.map((j) => (j.id === id ? { ...j, status: 'cancelled' } : j)),
  }));

export const heldOf = (d: Db, jobId: string) => d.held.filter((h) => h.jobId === jobId);

export const updateHeld = (id: string, patch: Partial<HeldQuestion>) =>
  change((d) =>
    syncHeld({ ...d, held: d.held.map((h) => (h.id === id ? { ...h, ...patch } : h)) }),
  );

/** What still blocks a question from being ready (the server decides readiness). */
export function blockers(h: HeldQuestion): HeldQuestion['reasons'] {
  return h.reasons.filter((r) => {
    if (r === 'missing-answer') return h.answer === null;
    if (r === 'missing-options') return h.options.filter((o) => o.trim()).length < 2;
    return true;
  });
}
