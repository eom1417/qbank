import { useNavigate } from 'react-router';
import { NO_ENHANCEMENTS, type Enhancements } from '../../../../contracts/ai-capabilities.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { useTriageChoice, type ActionCapability } from '../../providers/use-triage-choice.js';
import { recheckSource, rereadSource, retryImport } from '../api.js';
import type { EditorSource } from './OriginalPage.js';

type Queue = () => Promise<{ id: string } | null>;

/**
 * The jobs the editor may start on the question's book, each on the real pipeline: a check by
 * the owner's AI with only the capability asked for, reading the book again (the kept original,
 * or the same PDF chosen again), or retrying its failed import. Each opens its job page.
 */
export function useSourceJob(source: EditorSource) {
  const navigate = useNavigate();
  const triage = useTriageChoice();
  const provider = triage.provider
    ? (triage.provider.displayName ?? triage.provider.instanceId)
    : null;
  const start = useAction(async (queue: Queue) => {
    const job = await queue();
    if (job) void navigate(`/imports/${job.id}`);
  });
  const check = (enhance: Partial<Enhancements>) => async () =>
    triage.request && source
      ? recheckSource(source.id, { ...triage.request, enhance: { ...NO_ENHANCEMENTS, ...enhance } })
      : null;
  const request = triage.request;
  const model = request?.models.first;
  return {
    provider,
    /** A connected provider, and this kind of help switched on in Settings › AI. */
    allows: (capability: ActionCapability) =>
      provider !== null && triage.choice.actions.includes(capability),
    /** The owner's AI for an action of their own (a fix suggestion), or none. */
    target: request ? { instanceId: request.instanceId, ...(model ? { model } : {}) } : null,
    start,
    recheck: check({}),
    reclassify: check({ classify: true }),
    findAnswer: check({ findAnswer: true }),
    reread: (file: File | null) => async () => (source ? rereadSource(source.id, file) : null),
    retry: async () => (source ? retryImport(source.latestImport.id, {}) : null),
  };
}

export type SourceJob = ReturnType<typeof useSourceJob>;
