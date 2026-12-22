import { useCallback, useState } from 'react';
import type { ModelTier } from '../../../../contracts/sources.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useSession } from '../../identity/session.js';
import { fetchBanks } from '../../library/api.js';
import { useTriageChoice, type TriageRequest } from '../../providers/use-triage-choice.js';
import { bankFor, NEW_BANK } from '../destination.js';
import {
  enhancementsOf,
  pagesOf,
  yearOf,
  type Capability,
  type SourceKind,
} from './import-draft.js';
import { useFiles, useStart } from './use-import-send.js';

export type { Picked } from './use-import-send.js';

export interface ImportConfig {
  /** A bank of the owner's, or NEW_BANK for a new one named `newBank` (FR-04-003). */
  bankId: string;
  newBank: string;
  kind: SourceKind;
  pages: string;
  /** With an answer-key file: the bank's question file it answers (M6.3). */
  answersFor: string;
  rights: boolean;
  capabilities: Capability[];
  /** The once-per-account agreement to send material to the AI (Q8), when it is needed. */
  consent: boolean;
  /** Where the pipeline's lessons start (Q14): light unless strong is chosen. */
  tier: ModelTier;
  /** The owner approved the AI use the server asked about (DEC-18). */
  approved: boolean;
}

const START: Omit<ImportConfig, 'bankId'> = {
  newBank: '',
  kind: 'book',
  pages: '',
  answersFor: '',
  rights: false,
  capabilities: [],
  consent: false,
  tier: 'light',
  approved: false,
};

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
  return { ai, pipeline, consentNeeded, provider, view: triage.provider, consentFirst };
}

/** The owner's banks; the first is the destination until another (or a new one) is chosen. */
function useBanks(chosen: string) {
  const banks = useQuery(useCallback(() => fetchBanks(), []));
  const list = banks.state.status === 'ready' ? banks.state.data.banks : null;
  // With no bank yet, a new one is the destination.
  const first = list && (list[0]?.id ?? NEW_BANK);
  return { list, reload: banks.reload, bankId: chosen || (first ?? '') };
}

type Choice = ReturnType<typeof useAiChoice>;

/** Whether the destination is complete: a bank, or a name for the new one. */
const destinationSet = (config: ImportConfig, bankId: string) =>
  bankId === NEW_BANK ? config.newBank.trim() !== '' : bankId !== '';

/**
 * Whether the draft may start: rights confirmed, a destination, a valid range, the answered
 * file for an answer key, valid years and any AI consent.
 */
const allowedToStart = (config: ImportConfig, bankId: string, choice: Choice, years: boolean) =>
  config.rights &&
  destinationSet(config, bankId) &&
  pagesOf(config.pages) !== null &&
  (config.kind !== 'answers' || config.answersFor !== '') &&
  years &&
  (!choice.consentNeeded || config.consent);

/** The draft: files, configuration and Start (FR-04-011). */
export function useImportDraft(onStarted: () => void) {
  const [config, setConfig] = useState<ImportConfig>({ ...START, bankId: '' });
  const banks = useBanks(config.bankId);
  const files = useFiles();
  const choice = useAiChoice(config);
  // A new bank is created once, then chosen, so a second start goes to it too.
  const settle = async () => {
    await choice.consentFirst();
    const id = await bankFor(banks.bankId, config.newBank.trim());
    if (id !== banks.bankId) {
      setConfig((c) => ({ ...c, bankId: id, newBank: '' }));
      banks.reload();
    }
    return id;
  };
  // As in the accepted design, the next draft starts over (rights and AI again), same bank.
  const restart = () => {
    setConfig((c) => ({ ...START, bankId: c.bankId }));
    onStarted();
  };
  const settings = { ...config, ai: choice.ai, pipeline: choice.pipeline };
  const { start, started, approval } = useStart(files, settings, settle, restart);
  const ready = files.files.filter((f) => !f.problem);
  const years = files.files.every((f) => yearOf(f.year) !== null);
  const approvedIfAsked = approval === null || config.approved;
  const allowed = allowedToStart(config, banks.bankId, choice, years) && approvedIfAsked;
  return {
    ...files,
    banks: banks.list,
    config: { ...config, bankId: banks.bankId },
    setConfig,
    pagesValid: pagesOf(config.pages) !== null,
    ai: choice,
    approval,
    ready,
    start,
    started,
    canStart: ready.length > 0 && allowed && !start.busy,
  };
}

export type ImportDraft = ReturnType<typeof useImportDraft>;
