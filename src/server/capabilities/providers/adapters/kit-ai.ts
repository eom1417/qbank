import { z } from 'zod';
import type { AiTarget } from '../../../../contracts/providers.js';
import type { AiHostClient } from '../../../platform/ai-host/client.js';
import {
  parseModelOutput,
  type AiFailure,
  type AiProvider,
  type StructuredRequest,
  type StructuredResult,
} from '../domain/ai-provider.js';

/** One question can take a while on a busy subscription; the import waits this long. */
const ASK_TIMEOUT_MS = 180_000;
/** A research turn searches and reads pages first. */
const RESEARCH_TIMEOUT_MS = 420_000;

/** The provider's own words are kept this long at most (a stack trace says nothing more). */
const DETAIL_MAX = 300;

/**
 * The longest prompt the AI host accepts (`ai-host/src/turns/route.ts`, `AskRequest.prompt`),
 * and the budget QBank sends at most: a margin below it, so a request is split, never refused.
 */
export const HOST_PROMPT_LIMIT = 40_000;
const PROMPT_BUDGET = HOST_PROMPT_LIMIT - 2_000;

/** The kit's failure classes as QBank's readiness statuses (what the user sees and retries on). */
const FAILURES: Record<string, Exclude<AiFailure, 'invalid_output'>> = {
  usage_limit: 'no_quota',
  permission_error: 'no_permission',
  provider_error: 'invalid_key',
  transport_error: 'unreachable',
  timeout: 'unreachable',
};

/** A reply may wrap its JSON in prose or a code fence; only the object itself is read. */
function jsonObjectIn(text: string): string {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  return start >= 0 && end > start ? text.slice(start, end + 1) : text;
}

function promptOf<T>(request: StructuredRequest<T>): string {
  const text = request.parts.flatMap((part) => (part.type === 'text' ? [part.text] : []));
  const schema = JSON.stringify(z.toJSONSchema(request.schema));
  return [
    request.system,
    ...text,
    `Answer with one JSON object only, no prose and no code fence, matching this JSON Schema:\n${schema}`,
  ].join('\n\n');
}

/** One question to the chosen instance and model, with the page image when there is one. */
function askOf<T>(target: AiTarget, request: StructuredRequest<T>) {
  const image = request.parts.find((part) => part.type === 'image');
  return {
    instanceId: target.instanceId,
    ...(target.model ? { model: target.model } : {}),
    prompt: promptOf(request),
    ...(image?.type === 'image' ? { imagePngBase64: image.base64 } : {}),
    ...(request.research ? { research: true } : {}),
    timeoutMs: request.research ? RESEARCH_TIMEOUT_MS : ASK_TIMEOUT_MS,
  };
}

/** What may never be kept from a provider's words: addresses, keys and tokens, URL queries. */
const SECRETS: [RegExp, string][] = [
  [/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]'],
  [/\b(bearer|token|key|secret|password)\b[\s:=]+\S+/gi, '$1 [hidden]'],
  [/\b(sk|pk|rk|ghp|gho|xox[abp])[-_][\w-]{8,}/gi, '[key]'],
  [/[A-Za-z0-9+/_-]{32,}={0,2}/g, '[hidden]'],
  [/(https?:\/\/[^\s?#]+)[?#]\S*/g, '$1'],
];

/** A provider's words as they may be kept and shown (M41): no address, key or token in them. */
export const cleanWords = (words: string) =>
  SECRETS.reduce((text, [pattern, mask]) => text.replace(pattern, mask), words);

/** The kit's refusal as QBank's failure, with the provider's own words when it gave any. */
function failureOf(body: unknown): { ok: false; failure: AiFailure; detail?: string } {
  const error = (
    body as { error?: { reason?: string; detail?: unknown; message?: unknown } } | null
  )?.error;
  const failure = FAILURES[error?.reason ?? ''] ?? 'unexpected';
  // A request the host refused before asking (400) says why in `message`.
  const words = error?.detail ?? error?.message;
  const detail = typeof words === 'string' ? cleanWords(words).slice(0, DETAIL_MAX) : '';
  return { ok: false, failure, ...(detail ? { detail } : {}) };
}

/**
 * QBank's AI port on a provider instance of the kit (DEC-30): the user's own subscription or
 * key, one read-only turn per question. The reply is still checked by `parseModelOutput`.
 */
export function kitProvider(
  client: AiHostClient,
  ownerSession: string,
  target: AiTarget,
): AiProvider {
  const fits = <T>(request: StructuredRequest<T>) => promptOf(request).length <= PROMPT_BUDGET;
  return {
    fits,
    async generate<T>(request: StructuredRequest<T>): Promise<StructuredResult<T>> {
      if (!fits(request)) {
        const size = promptOf(request).length;
        const detail = `${request.name}: ${size} characters, over ${PROMPT_BUDGET}`;
        return { ok: false, failure: 'too_large', detail };
      }
      const reply = await client.ask(askOf(target, request), ownerSession);
      if (reply.status !== 200) {
        return failureOf(reply.body);
      }
      const text = String((reply.body as { text?: unknown }).text ?? '');
      const value = parseModelOutput(jsonObjectIn(text), request.schema);
      return value === null
        ? { ok: false, failure: 'invalid_output' }
        : { ok: true, value, usage: null };
    },
  };
}
