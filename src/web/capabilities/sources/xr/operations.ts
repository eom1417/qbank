import type { MessageKey } from '../../../platform/i18n/i18n.js';
import type { ActionCapability } from '../../providers/use-triage-choice.js';
import type { EditorSource } from './OriginalPage.js';

// S-18: the six repair operations, each mapped to what the server really does (BE-18).

export type OperationId = 'recheck' | 'reread' | 'reassemble' | 'retry' | 'enhance' | 'reclassify';
export const OPERATIONS: readonly OperationId[] = [
  'recheck',
  'reread',
  'reassemble',
  'retry',
  'enhance',
  'reclassify',
];

/** What an operation needs that may be missing now. */
export interface OperationNeeds {
  source: EditorSource;
  /** Whether the owner's AI is connected and this kind of help is on (Settings › AI). */
  allows(capability: ActionCapability): boolean;
}

const NEEDS_AI: Partial<Record<OperationId, ActionCapability>> = {
  recheck: 'correction',
  enhance: 'correction',
  reclassify: 'classify',
};
const RETRYABLE = new Set(['failed', 'partial_failure']);

/** Why an operation cannot run now, or null when it can. */
export function unavailable(id: OperationId, needs: OperationNeeds): MessageKey | null {
  const { source } = needs;
  if (!source) return 'xr.imp.op.noSource';
  const help = NEEDS_AI[id];
  if (help && !needs.allows(help)) return 'xr.imp.op.needsAi';
  if (id === 'retry' && !RETRYABLE.has(source.latestImport.stage)) return 'xr.imp.op.noFailure';
  return null;
}

/** The original is gone: reading the page again needs the same PDF chosen again (M50). */
export const needsFile = (id: OperationId, source: EditorSource) =>
  id === 'reread' && source !== null && !source.hasOriginal;

/** The roles a reassembly keeps: every unit the owner may change, as the import read it. */
export const rolesOf = (
  units: readonly { unitId: string; role: string; editable: boolean }[],
): { unitId: string; role: string }[] =>
  units.filter((u) => u.editable).map((u) => ({ unitId: u.unitId, role: u.role }));
