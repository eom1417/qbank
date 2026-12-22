import { useState } from 'react';
import type { ImportResponse, ModelTier } from '../../../../contracts/sources.js';
import { errorMessageKey } from '../../../platform/api/messages.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import type { MessageKey } from '../../../platform/i18n/i18n.js';
import type { TriageRequest } from '../../providers/use-triage-choice.js';
import { importSample, saveEditionYear, uploadFile } from '../api.js';
import { approvalReasons } from '../approval.js';
import { imageToPdf, UnreadableImage } from './image-pdf.js';
import {
  isImage,
  isImportable,
  pagesOf,
  sourceTypeOf,
  yearOf,
  type SourceKind,
} from './import-draft.js';

/** A chosen file; `file` is null for the sample book, read on the server (M28.1). */
export interface Picked {
  key: string;
  name: string;
  file: File | null;
  /** The book's edition year as typed (M42); empty keeps the year the server proposes. */
  year: string;
  sending: boolean;
  problem: MessageKey | null;
}

let picks = 0;
const picked = (name: string, file: File | null): Picked => ({
  key: `${(picks += 1)}-${name}`,
  name,
  file,
  year: '',
  sending: false,
  problem: file && !isImportable(name) ? 'xr.imp.file.type' : null,
});

/** The chosen files: added, removed, and each one's own state while it is sent. */
export function useFiles() {
  const [files, setFiles] = useState<Picked[]>([]);
  const set = (key: string, patch: Partial<Picked>) =>
    setFiles((list) => list.map((f) => (f.key === key ? { ...f, ...patch } : f)));
  const add = (list: File[]) => setFiles((x) => [...x, ...list.map((f) => picked(f.name, f))]);
  const addSample = (name: string) => setFiles((x) => [...x, picked(name, null)]);
  const remove = (key: string) => setFiles((x) => x.filter((f) => f.key !== key));
  return { files, set, add, addSample, remove };
}

/** What one upload sends besides the file: the draft's settings and the AI choice. */
export interface SendSettings {
  kind: SourceKind;
  pages: string;
  answersFor: string;
  tier: ModelTier;
  approved: boolean;
  ai: TriageRequest | null;
  pipeline: boolean;
}

/** One file's upload, then its edition year when the owner typed one; the sample is the server's. */
async function sendOne(f: Picked, bankId: string, s: SendSettings): Promise<ImportResponse> {
  if (!f.file) return importSample(bankId);
  const options = {
    ...(pagesOf(s.pages) ?? { pageFrom: '', pageTo: '' }),
    language: 'auto' as const,
    sourceType: sourceTypeOf(s.kind),
    triage: s.ai,
    aiMode: s.ai && s.pipeline ? ('pipeline' as const) : ('verify' as const),
    aiApproved: s.approved,
    answersFor: s.answersFor,
    aiTier: s.tier,
  };
  const file = isImage(f.name) ? await imageToPdf(f.file) : f.file;
  const job = await uploadFile(bankId, file, options);
  const year = yearOf(f.year)?.year ?? null;
  if (year !== null) await saveEditionYear(job.sourceId, year);
  return job;
}

/** Why a file did not go: a picture this browser cannot open, or the server's own reason. */
const problemOf = (error: unknown): MessageKey =>
  error instanceof UnreadableImage ? 'xr.imp.file.image' : errorMessageKey(error);

type Files = ReturnType<typeof useFiles>;

/**
 * Start: the bank is settled first (a new one is created once), then every ready file is sent on
 * its own; a refused one keeps its row with the reason. A cost the owner must approve first
 * (DEC-18) stops the start and is asked for.
 */
export function useStart(
  draft: Files,
  settings: SendSettings,
  before: () => Promise<string>,
  onStarted: () => void,
) {
  const [started, setStarted] = useState(0);
  const [approval, setApproval] = useState<string[] | null>(null);
  const start = useAction(async () => {
    const bankId = await before();
    setApproval(null);
    let sent = 0;
    for (const f of draft.files.filter((x) => !x.problem)) {
      draft.set(f.key, { sending: true, problem: null });
      try {
        await sendOne(f, bankId, settings);
        sent += 1;
        draft.remove(f.key);
      } catch (error) {
        const reasons = approvalReasons(error);
        draft.set(f.key, { sending: false, problem: reasons ? null : problemOf(error) });
        if (reasons) {
          setApproval(reasons);
          break;
        }
      }
    }
    setStarted(sent);
    if (sent > 0) onStarted();
  });
  return { start, started, approval };
}
