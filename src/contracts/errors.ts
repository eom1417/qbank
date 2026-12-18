import { z } from 'zod';

/** Stable machine-readable error codes shared by the API and the SPA. */
export const ErrorCode = z.enum([
  'validation_failed',
  'unauthenticated',
  'invalid_credentials',
  'pairing_required',
  'email_taken',
  'name_taken',
  'invalid_token',
  'not_found',
  'forbidden_origin',
  'payload_too_large',
  'file_unsupported',
  'file_corrupt',
  'file_protected',
  'too_many_pages',
  'approval_required',
  'not_retryable',
  'version_conflict',
  'not_approvable',
  'answers_differ',
  'not_enough_questions',
  'already_answered',
  'nothing_to_retry',
  'exam_ended',
  'question_locked',
  'original_deleted',
  /** "Read the book again" with a file other than the one the book was imported from (M50). */
  'different_file',
  'too_many_attempts',
  'page_too_large',
  'backup_too_new',
  'ai_host_unavailable',
  'ai_host_busy',
  'channel_paused',
  'share_not_started',
  'share_ended',
  'share_limit_reached',
  'attempts_used',
  'wrong_code',
  'links_unavailable',
  'not_revealed_yet',
  'operator_only',
  /** An import by the pipeline sends the file to the user's AI: consent first (M34, Q8). */
  'ai_consent_required',
  /** A server imports only with the user's AI, by the pipeline: no rule-only import (Q7, Z4). */
  'ai_required',
  'internal',
]);
export type ErrorCode = z.infer<typeof ErrorCode>;

export const ErrorResponse = z
  .object({
    error: z
      .object({
        code: ErrorCode,
        fields: z.record(z.string(), z.string()).optional(),
      })
      .strict(),
  })
  .strict();
export type ErrorResponse = z.infer<typeof ErrorResponse>;
