import type { Clock } from '../../../platform/clock.js';
import type { BlobStore } from '../../../platform/storage/blob-store.js';
import type { ImportAi } from '../../providers/index.js';
import type { Questions } from '../../questions/index.js';
import type { ImportRepository } from '../adapters/import-repository.js';
import type { StepCache } from '../adapters/step-cache.js';
import type { BlockRepository } from '../adapters/import-blocks.js';
import type { MeasurementRepository } from '../adapters/measurements.js';
import type { ReadDocling } from '../adapters/docling.js';

export interface SourcesDeps {
  /** Why a job failed, for the owner's log (M17.3): codes and the error, never page text. */
  log: { error(details: object, message: string): void };
  imports: ImportRepository;
  blobs: BlobStore;
  questions: Questions;
  /** Whether the bank is the account's (from the library): another's is the neutral not-found. */
  ownsBank(ownerId: string, bankId: string): Promise<boolean>;
  /** The user's own AI connections (opened only for their own jobs). */
  ai: ImportAi;
  clock: Clock;
  /** Whether a source link opens (a study note never shows a dead link, DEC-34). */
  checkLink(url: string): Promise<boolean>;
  newId: () => string;
  maxUploadBytes: number;
  maxPages: number;
  /** The sample bank's PDF, imported in one click by a new owner (M28.1). */
  samplePdf: string;
  /** How long an original stays after its import ends, unless the user deletes it first. */
  originalRetentionMs: number;
  /** Imports running at once across accounts, never two for one account (M31, B2). */
  workers: number;
  /** A server (`accounts`) reads with the pipeline by default; a local install as before. */
  mode: 'local' | 'accounts';
  /** Uploads are imported only with the user's AI, by the pipeline (Q7, Z4; config). */
  requiresAi: boolean;
  /** The document engine (Docling) when installed; absent keeps the page-reading lines. */
  readDocling?: ReadDocling;
  /** When the account agreed to send files to its AI provider (identity, Q8); null until then. */
  aiConsentOf(ownerId: string): Promise<Date | null>;
  /** Judged AI lesson steps kept 7 days: a resumed import never pays twice (M34, Q23). */
  steps: StepCache;
  /** A pipeline import's units with their roles, kept 7 days for the review editor (Q26). */
  blocks: BlockRepository;
  /** The weekly measurement's results: which approved models it unapproved (Q15). */
  measurements: MeasurementRepository;
}
