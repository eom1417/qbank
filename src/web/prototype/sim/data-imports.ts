/** Synthetic import jobs, held questions and the AI capability catalogue. */

export const STAGES = ['map', 'read', 'detect', 'link', 'check', 'save'] as const;
export type Stage = (typeof STAGES)[number];

export type JobStatus =
  'running' | 'waiting' | 'paused' | 'partial' | 'failed' | 'done' | 'cancelled';

export interface ImportJob {
  id: string;
  file: string;
  bankId: string;
  bookTitle: string;
  editionYear: number;
  status: JobStatus;
  /** When it started (epoch ms); running jobs advance from here in the simulation. */
  startedAt: number;
  pagesTotal: number;
  /** Pages already read when the simulation started this job. */
  pagesAtStart: number;
  /** Final counts, known once the job has found its questions. */
  found: number;
  held: number;
  capabilities: string[];
  /** Why it failed, or the provider's limit for a paused job. */
  note: string | null;
  ahead: number;
  endedDaysAgo: number | null;
  /** Simulated reading speed while running. */
  secondsPerPage: number;
}

export const HELD_REASONS = [
  'missing-answer',
  'missing-options',
  'missing-figure',
  'ambiguous-link',
  'boundary',
  'order-table',
  'fidelity',
  'import-error',
  'duplicate',
  'reported',
] as const;
export type HeldReason = (typeof HELD_REASONS)[number];

export type HeldStatus = 'held' | 'ready' | 'excluded' | 'deferred';
export interface HeldQuestion {
  id: string;
  jobId: string;
  bankId: string;
  bookId: string;
  book: string;
  printed: string;
  page: number;
  reasons: HeldReason[];
  status: HeldStatus;
  stem: string;
  options: string[];
  /** Letter from the source; null when the book printed none. */
  answer: string | null;
  explanation: string;
  /** For duplicates: the other question in the pair. */
  pairOf?: string;
  version: number;
}

const HOUR = 3_600_000;
type JobRow = [
  string,
  string,
  string,
  string,
  number,
  JobStatus,
  number,
  number,
  number,
  number,
  number,
];
const JOB_ROWS: JobRow[] = [
  [
    'j-run',
    'Cardiology lecture notes.pdf',
    'cardio',
    'Cardiology lecture notes',
    2025,
    'running',
    0,
    112,
    38,
    0,
    0,
  ],
  [
    'j-wait',
    'Renal handbook 2022.pdf',
    'cardio',
    'Renal handbook',
    2022,
    'waiting',
    0.05,
    90,
    0,
    0,
    0,
  ],
  [
    'j-pause',
    'Pharmacology notes.pdf',
    'medicine',
    'Pharmacology notes',
    2024,
    'paused',
    2,
    64,
    40,
    0,
    0,
  ],
  [
    'j-part',
    'Medicine review 2025.pdf',
    'medicine',
    'Simulated Review Bank · Medicine',
    2025,
    'partial',
    26,
    240,
    240,
    10,
    8,
  ],
  [
    'j-fail',
    'Scanned exam paper.pdf',
    'medicine',
    'Scanned exam paper',
    2019,
    'failed',
    50,
    40,
    12,
    0,
    0,
  ],
  [
    'j-done',
    'ECG atlas.pdf',
    'cardio',
    'Simulated Review Bank · Cardiology',
    2024,
    'done',
    75,
    196,
    196,
    5,
    0,
  ],
];
const NOTES: Record<string, string> = {
  'j-pause': 'limit',
  'j-fail': 'damaged',
};

export function seedJobs(now: number): ImportJob[] {
  return JOB_ROWS.map(
    ([id, file, bankId, bookTitle, year, status, hoursAgo, total, atStart, found, held]) => ({
      id,
      file,
      bankId,
      bookTitle,
      editionYear: year,
      status,
      startedAt: now - hoursAgo * HOUR,
      pagesTotal: total,
      pagesAtStart: atStart,
      found,
      held,
      capabilities: id === 'j-pause' ? ['reading', 'missing-answer'] : [],
      note: NOTES[id] ?? null,
      ahead: status === 'waiting' ? 1 : 0,
      endedDaysAgo: hoursAgo > 24 ? Math.floor(hoursAgo / 24) : null,
      secondsPerPage: 4,
    }),
  );
}

type HeldRow = [string, string, number, HeldReason[], string, string[], string | null, string];
const HELD_ROWS: HeldRow[] = [
  [
    'h-1',
    'Q 112',
    141,
    ['missing-answer'],
    'A 58-year-old woman has a serum potassium of 6.8 mmol/L with peaked T waves. What is the first treatment?',
    [
      'Intravenous calcium gluconate',
      'Oral potassium binder',
      'Intravenous furosemide',
      'Haemodialysis',
    ],
    null,
    'Calcium stabilises the myocardium within minutes.',
  ],
  [
    'h-2',
    'Q 118',
    146,
    ['missing-figure'],
    'The chest radiograph below shows the most likely cause of his breathlessness. Which is it?',
    ['Pneumothorax', 'Pleural effusion', 'Lobar collapse', 'Pulmonary oedema'],
    'B',
    'Meniscus sign at the costophrenic angle.',
  ],
  [
    'h-3',
    'Q 121',
    149,
    ['ambiguous-link', 'boundary'],
    'Following on from the case above, which investigation confirms the diagnosis?',
    ['Serum lipase', 'Abdominal ultrasound', 'CT abdomen', 'Liver function tests'],
    'C',
    '',
  ],
  [
    'h-4',
    'Q 130',
    155,
    ['order-table'],
    'Using the table of arterial gas values, which patient has a mixed disorder?',
    ['Patient 1', 'Patient 2', 'Patient 3'],
    'B',
    'Table rows were read out of order on this page.',
  ],
  [
    'h-5',
    'Q 133',
    157,
    ['fidelity'],
    'Which drug is contraindicated in a patient with second-degree heart block?',
    ['Verapamil', 'Atropine', 'Isoprenaline', 'Adrenaline'],
    'A',
    '',
  ],
  [
    'h-6',
    'Q 140',
    161,
    ['duplicate'],
    'All of the following cause a raised anion gap acidosis EXCEPT:',
    ['Ketoacidosis', 'Lactic acidosis', 'Diarrhoea', 'Methanol'],
    'C',
    'Diarrhoea loses bicarbonate: normal anion gap.',
  ],
  [
    'h-7',
    'Q 22',
    47,
    ['duplicate'],
    'All of the following cause a raised anion gap acidosis:',
    ['Ketoacidosis', 'Lactic acidosis', 'Diarrhoea', 'Methanol'],
    'C',
    'Diarrhoea loses bicarbonate: normal anion gap.',
  ],
  [
    'h-8',
    'Q 151',
    170,
    ['reported'],
    'A learner reported that option D repeats option B in this question about hyperthyroidism.',
    ['Carbimazole', 'Propranolol', 'Radioiodine', 'Propranolol'],
    'A',
    '',
  ],
];

export const SEED_HELD: HeldQuestion[] = HELD_ROWS.map(
  ([id, printed, page, reasons, stem, options, answer, explanation]) => ({
    id,
    jobId: 'j-part',
    bankId: 'medicine',
    bookId: 'bk-med-25',
    book: 'Simulated Review Bank · Medicine (2025)',
    printed,
    page,
    reasons,
    status: 'held',
    stem,
    options,
    answer,
    explanation,
    ...(id === 'h-6' ? { pairOf: 'h-7' } : {}),
    version: 1,
  }),
);

/** Every AI capability, independent and off by default (DEC-48/54). */
export const CAPABILITIES = [
  'mapping',
  'reading',
  'correction',
  'organisation',
  'missing-answer',
  'verify',
  'explain',
  'classify',
  'audit',
] as const;
export type Capability = (typeof CAPABILITIES)[number];
