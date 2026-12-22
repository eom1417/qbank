import { z } from 'zod';
import {
  ApprovedModelsResponse,
  ImportListResponse,
  ImportResponse,
  MediaListResponse,
  type ModelTier,
  SourceListResponse,
  type RetryImportRequest,
  type SourceLanguage,
  type SourceType,
  RecentImportsResponse,
} from '../../../contracts/sources.js';
import { apiRequest } from '../../platform/api/client.js';
import type { TriageRequest } from '../providers/use-triage-choice.js';

export interface UploadOptions {
  pageFrom: string;
  pageTo: string;
  language: SourceLanguage;
  sourceType: SourceType;
  /** The AI triage (DEC-33): instance, models per role, improvement; none without AI. */
  triage: TriageRequest | null;
  aiMode: AiMode;
  aiApproved: boolean;
  answersFor: string;
  /** Where the pipeline's lessons start (Q14); light unless strong is chosen. */
  aiTier: ModelTier;
}

/** How the AI helps; `pipeline` is the server's reading (M34). */
export type AiMode = 'verify' | 'read' | 'pipeline';

const ROLE_FIELDS = {
  first: 'aiFirstModel',
  second: 'aiSecondModel',
  judge: 'aiJudgeModel',
  improver: 'aiImproverModel',
} as const;

/** The AI fields of an upload; pages are read (or marks checked) by the first solver's model. */
function appendTriage(form: FormData, triage: TriageRequest, mode: AiMode) {
  form.append('aiProviderId', triage.instanceId);
  form.append('aiMode', mode);
  form.append('aiEnhance', JSON.stringify(triage.enhance));
  if (triage.models.first) form.append('aiModel', triage.models.first);
  for (const [role, field] of Object.entries(ROLE_FIELDS)) {
    const model = triage.models[role as keyof typeof ROLE_FIELDS];
    if (model) form.append(field, model);
  }
}

/** One file per request; the fields go first, as the server reads them before the file. */
export function uploadFile(bankId: string, file: File, options: UploadOptions) {
  const form = new FormData();
  form.append('rightsConfirmed', 'true');
  form.append('language', options.language);
  form.append('sourceType', options.sourceType);
  if (options.pageFrom) form.append('pageFrom', options.pageFrom);
  if (options.pageTo) form.append('pageTo', options.pageTo);
  if (options.triage) appendTriage(form, options.triage, options.aiMode);
  if (options.triage && options.aiMode === 'pipeline') form.append('aiTier', options.aiTier);
  if (options.aiApproved) form.append('aiApproved', 'true');
  if (options.sourceType === 'answer_key') form.append('answersFor', options.answersFor);
  form.append('file', file);
  return apiRequest('POST', `/api/banks/${bankId}/imports`, ImportResponse, form);
}

export const fetchImport = (id: string) => apiRequest('GET', `/api/imports/${id}`, ImportResponse);

/** The account's latest imports, running or ended, newest first (BE-22). */
export const fetchImports = () => apiRequest('GET', '/api/imports', ImportListResponse);

/** The approved light and strong models per provider kind (Q14), for the import form. */
export const fetchApprovedModels = () =>
  apiRequest('GET', '/api/ai/approved-models', ApprovedModelsResponse);

/** The sample bank's ten questions into this bank, read by the rules (M28.1). */
export const importSample = (bankId: string) =>
  apiRequest('POST', `/api/banks/${bankId}/imports/sample`, ImportResponse, {});

export const retryImport = (id: string, body: RetryImportRequest) =>
  apiRequest('POST', `/api/imports/${id}/retry`, ImportResponse, body);

export const cancelImport = (id: string) => apiRequest('DELETE', `/api/imports/${id}`, z.null());

/** The AI checks a source's saved questions again, as a background job (DEC-33). */
export const recheckSource = (sourceId: string, triage: TriageRequest) =>
  apiRequest('POST', `/api/sources/${sourceId}/recheck`, ImportResponse, {
    aiProviderId: triage.instanceId,
    ...(triage.models.first ? { aiModel: triage.models.first } : {}),
    enhance: triage.enhance,
    models: triage.models,
  });

/** Deletes a source's stored original; its questions stay (FR-19-001). */
/** "Read the book again" (M50): the kept original, or the same PDF chosen again. */
export function rereadSource(sourceId: string, file: File | null) {
  const form = file ? new FormData() : undefined;
  form?.append('file', file as File);
  return apiRequest('POST', `/api/sources/${sourceId}/reread`, ImportResponse, form);
}

export const deleteOriginal = (sourceId: string) =>
  apiRequest('DELETE', `/api/sources/${sourceId}/original`, z.null());

/** The owner's edition year of a source (M42); null clears it. */
export const saveEditionYear = (sourceId: string, editionYear: number | null) =>
  apiRequest('PATCH', `/api/sources/${sourceId}`, z.null(), { editionYear });

export const fetchSources = (bankId: string) =>
  apiRequest('GET', `/api/banks/${bankId}/sources`, SourceListResponse);

/** Stages after which an import no longer changes. */
export const FINISHED_STAGES = new Set([
  'completed',
  'needs_review',
  'partial_failure',
  'failed',
  'cancelled',
]);

type AheadRule = Exclude<Intl.LDMLPluralRule, 'zero'>;

/**
 * What a waiting import says about its place (M31, B2): how many files start before it, in the
 * UI language's plural form; null once it runs. Never whose files they are.
 */
export function queueMessage(
  locale: string,
  position: number | null,
): { key: 'import.queue.next' | `import.queue.ahead.${AheadRule}`; n: number } | null {
  if (position === null) return null;
  if (position === 0) return { key: 'import.queue.next', n: 0 };
  const rule = new Intl.PluralRules(locale).select(position);
  return { key: `import.queue.ahead.${rule === 'zero' ? 'other' : rule}`, n: position };
}

export const fetchImportMedia = (id: string) =>
  apiRequest('GET', `/api/imports/${id}/media`, MediaListResponse);

/** The picture itself; the browser sends the session cookie, the server checks the owner. */
export const mediaSrc = (mediaId: string) => `/api/media/${mediaId}`;

/** The account's recently finished imports, for Home's notices. */
export const fetchRecentImports = () =>
  apiRequest('GET', '/api/imports/recent', RecentImportsResponse);
