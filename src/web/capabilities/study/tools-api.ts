import { z } from 'zod';
import {
  HighlightsResponse,
  SessionMapResponse,
  type HighlightChangeRequest,
  type NewHighlightRequest,
} from '../../../contracts/study-tools.js';
import { ItemResponse } from '../../../contracts/study.js';
import { apiRequest } from '../../platform/api/client.js';
import type { HighlightApi } from '../exam-ui/use-highlights.js';

const itemPath = (sessionId: string, position: number) =>
  `/api/study/sessions/${sessionId}/items/${position}`;

/** The learner's highlights on one session item (STU-04). */
export function highlightsOf(sessionId: string, position: number): HighlightApi {
  const at = `${itemPath(sessionId, position)}/highlights`;
  return {
    load: () => apiRequest('GET', at, HighlightsResponse),
    add: (highlight: NewHighlightRequest) => apiRequest('POST', at, HighlightsResponse, highlight),
    remove: async (id: string) => {
      await apiRequest('DELETE', `${at}/${id}`, z.null());
    },
    change: (id: string, change: HighlightChangeRequest) =>
      apiRequest('PATCH', `${at}/${id}`, HighlightsResponse, change),
  };
}

/** Sets the options struck out on one session item (STU-05); the item comes back. */
export const saveEliminated = (sessionId: string, position: number, letters: string[]) =>
  apiRequest('PUT', `${itemPath(sessionId, position)}/eliminated`, ItemResponse, { letters });

/** A Tutor session's question map: answered, flagged and right or wrong by position (NAV-01). */
export const fetchSessionMap = (sessionId: string) =>
  apiRequest('GET', `/api/study/sessions/${sessionId}/map`, SessionMapResponse);
