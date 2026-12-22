import { useCallback, useState } from 'react';
import { errorMessageKey } from '../../../platform/api/messages.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import type { MessageKey } from '../../../platform/i18n/i18n.js';
import { useSession } from '../../identity/session.js';
import { fetchBanks } from '../../library/api.js';
import { useTriageChoice, type TriageRequest } from '../../providers/use-triage-choice.js';
import { importSample, uploadFile } from '../api.js';
import {
  enhancementsOf,
  isImportable,
  pagesOf,
  sourceTypeOf,
  type Capability,
  type SourceKind,
} from './import-draft.js';

export interface ImportConfig {
  bankId: string;
  kind: SourceKind;
  pages: string;
  rights: boolean;
  capabilities: Capability[];
  /** The once-per-account agreement to send material to the AI (Q8), when it is needed. */
  consent: boolean;
}

/** A chosen file; `file` is null for the sample book, read on the server (M28.1). */
export interface Picked {
  key: string;
  name: string;
  file: File | null;
  sending: boolean;
  problem: MessageKey | null;
}

const START: Omit<ImportConfig, 'bankId'> = {
  kind: 'book',
  pages: '',
  rights: false,
  capabilities: [],
  consent: false,
};

let picks = 0;
const picked = (name: string, file: File | null): Picked => ({
  key: `${(picks += 1)}-${name}`,
  name,
  file,
  sending: false,
  problem: file && !isImportable(name) ? 'xr.imp.file.type' : null,
});

/** The AI of this import: the connected provider with only the chosen capabilities, or none. */
function aiOf(request: TriageRequest | null, chosen: readonly Capability[]) {
  if (!request || chosen.length === 0) return null;
  return { ...request, enhance: enhancementsOf(chosen) };
}

function useAiChoice(config: ImportConfig) {
  const triage = useTriageChoice();
  const session = useSession();
  const ai = aiOf(triage.request, config.capabilities);
  const account = session.state.status === 'signed-in' ? session.state.account : null;
  const pipeline = session.mode === 'accounts';
  const consentNeeded = pipeline && ai !== null && !account?.aiConsentAt;
  const provider = triage.provider
    ? (triage.provider.displayName ?? triage.provider.instanceId)
    : null;
  const consentFirst = async () => {
    if (consentNeeded) await session.consentToAi();
  };
  return { ai, pipeline, consentNeeded, provider, consentFirst };
}

/** The chosen files: added, removed, and each one's own state while it is sent. */
function useFiles() {
  const [files, setFiles] = useState<Picked[]>([]);
  const set = (key: string, patch: Partial<Picked>) =>
    setFiles((list) => list.map((f) => (f.key === key ? { ...f, ...patch } : f)));
  const add = (list: File[]) => setFiles((x) => [...x, ...list.map((f) => picked(f.name, f))]);
  const addSample = (name: string) => setFiles((x) => [...x, picked(name, null)]);
  const remove = (key: string) => setFiles((x) => x.filter((f) => f.key !== key));
  return { files, set, add, addSample, remove };
}

type Choice = ReturnType<typeof useAiChoice>;

/** One file's upload with the draft's settings; the sample book is read on the server. */
function sendOne(f: Picked, bankId: string, config: ImportConfig, choice: Choice) {
  if (!f.file) return importSample(bankId);
  const options = {
    ...(pagesOf(config.pages) ?? { pageFrom: '', pageTo: '' }),
    language: 'auto' as const,
    sourceType: sourceTypeOf(config.kind),
    triage: choice.ai,
    aiMode: choice.ai && choice.pipeline ? ('pipeline' as const) : ('verify' as const),
    aiApproved: false,
    answersFor: '',
    aiTier: 'light' as const,
  };
  return uploadFile(bankId, f.file, options);
}

/** Start: every ready file is sent on its own; a refused one keeps its row with the reason. */
function useStart(
  draft: ReturnType<typeof useFiles>,
  send: (f: Picked) => Promise<unknown>,
  before: () => Promise<void>,
  onStarted: () => void,
) {
  const [started, setStarted] = useState(0);
  const start = useAction(async () => {
    await before();
    let sent = 0;
    for (const f of draft.files.filter((x) => !x.problem)) {
      draft.set(f.key, { sending: true, problem: null });
      try {
        await send(f);
        sent += 1;
        draft.remove(f.key);
      } catch (error) {
        draft.set(f.key, { sending: false, problem: errorMessageKey(error) });
      }
    }
    setStarted(sent);
    if (sent > 0) onStarted();
  });
  return { start, started };
}

/** The owner's banks; the first is the destination until another is chosen. */
function useBanks(chosen: string) {
  const banks = useQuery(useCallback(() => fetchBanks(), []));
  const list = banks.state.status === 'ready' ? banks.state.data.banks : null;
  return { list, bankId: chosen || (list?.[0]?.id ?? '') };
}

/** Whether the draft may start: rights confirmed, a bank, a valid range and any AI consent. */
const allowedToStart = (config: ImportConfig, bankId: string, choice: Choice) =>
  config.rights &&
  bankId !== '' &&
  pagesOf(config.pages) !== null &&
  (!choice.consentNeeded || config.consent);

/** The draft: files, configuration and Start (FR-04-011). */
export function useImportDraft(onStarted: () => void) {
  const [config, setConfig] = useState<ImportConfig>({ ...START, bankId: '' });
  const { list, bankId } = useBanks(config.bankId);
  const files = useFiles();
  const choice = useAiChoice(config);
  const send = (f: Picked) => sendOne(f, bankId, config, choice);
  // As in the accepted design, the next draft starts over (rights and AI again), same bank.
  const restart = () => {
    setConfig({ ...START, bankId: config.bankId });
    onStarted();
  };
  const { start, started } = useStart(files, send, choice.consentFirst, restart);
  const ready = files.files.filter((f) => !f.problem);
  const allowed = allowedToStart(config, bankId, choice);
  return {
    ...files,
    banks: list,
    config: { ...config, bankId },
    setConfig,
    pagesValid: pagesOf(config.pages) !== null,
    ai: choice,
    ready,
    start,
    started,
    canStart: ready.length > 0 && allowed && !start.busy,
  };
}

export type ImportDraft = ReturnType<typeof useImportDraft>;
