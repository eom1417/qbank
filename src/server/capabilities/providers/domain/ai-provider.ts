import { z } from 'zod';
import type { AiCapability } from '../../../../contracts/ai-capabilities.js';
import type { AiOutcomeStatus } from '../../../../contracts/providers.js';

/** A part of the user's own material sent with a task: page text or a page image. */
type ContentPart =
  | { type: 'text'; text: string }
  | { type: 'image'; mediaType: 'image/png' | 'image/jpeg'; base64: string };

export interface StructuredRequest<T> {
  /** Schema name sent to the provider (letters, digits, underscores). */
  name: string;
  /**
   * The AI feature it serves (A2): sent only when that feature is allowed. One request may serve
   * several (the detection's help and OCR fixes read the same lines); each takes only its part.
   */
  capability: AiCapability | readonly AiCapability[];
  system: string;
  parts: readonly ContentPart[];
  schema: z.ZodType<T>;
  /** May search and read the web for sources (a study note, DEC-34); nothing else ever runs. */
  research?: boolean;
}

/**
 * Why a request got no answer. `invalid_output`: a reply in the wrong shape; `too_large`: the
 * request is over what the AI host accepts, so it was never sent (split it, never send it again).
 */
export type AiFailure =
  Exclude<AiOutcomeStatus, 'unchecked' | 'ready'> | 'invalid_output' | 'too_large';

interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
}

export type StructuredResult<T> =
  | { ok: true; value: T; usage: TokenUsage | null }
  /** `detail`: the provider's own words when it gave any (M36), for the user to act on. */
  | { ok: false; failure: AiFailure; detail?: string };

/**
 * The only way the product talks to a model (FR-08-010): no vendor is hard-wired. Today the one
 * adapter is a provider instance of the AI providers kit (the user's own subscription or key,
 * DEC-30); tests use recorded replies.
 */
export interface AiProvider {
  generate<T>(request: StructuredRequest<T>): Promise<StructuredResult<T>>;
  /** Whether the request is small enough to send as it is; absent: any size is sent. */
  fits?<T>(request: StructuredRequest<T>): boolean;
}

/**
 * Model output is untrusted data: it must be JSON and match the schema exactly, or it is
 * rejected as a whole. Nothing from a rejected answer is stored.
 */
export function parseModelOutput<T>(raw: string, schema: z.ZodType<T>): T | null {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }
  const parsed = schema.safeParse(json);
  return parsed.success ? parsed.data : null;
}
