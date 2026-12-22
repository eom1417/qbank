import { ApiError } from '../../platform/api/client.js';

/**
 * Why the server asks the owner to approve the AI use first (DEC-18, FR-22-008): the reasons of
 * an `approval_required` refusal, or null for any other failure.
 */
export function approvalReasons(error: unknown): string[] | null {
  if (!(error instanceof ApiError) || error.code !== 'approval_required') return null;
  return Object.keys(error.fields);
}
