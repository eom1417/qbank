import { z } from 'zod';
import type { AiTarget } from '../../../contracts/providers.js';
import {
  ActiveSessionsResponse,
  AnswerImpactResponse,
  DueResponse,
  type MixShares,
  ExamStateResponse,
  type ExamTiming,
  AiExplanationResponse,
  ItemResponse,
  MarkResponse,
  PreviewResponse,
  SessionResponse,
  SummaryResponse,
  type StudyKind,
  type StudyScope,
} from '../../../contracts/study.js';
import {
  BooksResponse,
  InviteCreated,
  InviteListResponse,
} from '../../../contracts/study-invites.js';
import { FacetsResponse, type Standing } from '../../../contracts/study-facets.js';
import { NotesResponse } from '../../../contracts/review.js';
import { apiRequest } from '../../platform/api/client.js';

const session = (id: string) => `/api/study/sessions/${id}`;

export const previewStudy = (scope: StudyScope, kind: StudyKind, shares?: MixShares) =>
  apiRequest('POST', '/api/study/preview', PreviewResponse, {
    scope,
    kind,
    ...(shares ? { shares } : {}),
  });

/** The question books of these banks, from whichever library they are (M43). */
export const fetchBooks = (bankIds: readonly string[]) =>
  apiRequest('POST', '/api/study/books', BooksResponse, { bankIds });

/** The scope's filter values and counts, cascaded on the server from its picks (FLT-01). */
export const fetchFacets = (
  scope: StudyScope,
  asked: { kind?: StudyKind | undefined; status?: Standing | undefined } = {},
) =>
  apiRequest('POST', '/api/study/facets', FacetsResponse, {
    scope,
    ...(asked.kind ? { kind: asked.kind } : {}),
    ...(asked.status ? { status: asked.status } : {}),
  });

export const startStudy = (scope: StudyScope, kind: StudyKind, size: number, shares?: MixShares) =>
  apiRequest('POST', '/api/study/sessions', SessionResponse, {
    scope,
    kind,
    size,
    mode: 'tutor',
    ...(shares && kind === 'smart_mix' ? { shares } : {}),
  });

export const fetchDue = (bankIds: readonly string[]) =>
  apiRequest('GET', `/api/study/due?bankIds=${bankIds.join(',')}`, DueResponse);

export const fetchActiveSessions = () =>
  apiRequest('GET', '/api/study/sessions', ActiveSessionsResponse);

export const fetchSession = (id: string) => apiRequest('GET', session(id), SessionResponse);

/** Reading a question has no side effect, so it also serves to fetch one ahead (M34 U3). */
export const fetchItem = (id: string, position: number) =>
  apiRequest('GET', `${session(id)}/items/${position}`, ItemResponse);

/** Where a question's picture is shown from (the owner's own media). */
/** A picture of a session, served only where that session shows it (M43). */
export const pictureUrlOf = (sessionId: string) => (id: string) =>
  `/api/study/sessions/${sessionId}/pictures/${id}`;

export const sendAnswer = (id: string, position: number, chosen: string[], seconds: number) =>
  apiRequest('POST', `${session(id)}/items/${position}/answer`, ItemResponse, { chosen, seconds });

export const savePosition = (id: string, position: number) =>
  apiRequest('POST', `${session(id)}/position`, SessionResponse, { position });

export const finishStudy = (id: string) =>
  apiRequest('POST', `${session(id)}/finish`, SessionResponse, {});

export const fetchSummary = (id: string) =>
  apiRequest('GET', `${session(id)}/summary`, SummaryResponse);

export const retryWrong = (id: string) =>
  apiRequest('POST', `${session(id)}/retry-wrong`, SessionResponse, {});

export const explainWithAi = (id: string, position: number, target: AiTarget) =>
  apiRequest(
    'POST',
    `${session(id)}/items/${position}/ai-explanation`,
    AiExplanationResponse,
    target,
  );

/** The account's own flag and favourite on a session item's question (owner or learner). */
export const setMark = (
  id: string,
  position: number,
  mark: { flagged?: boolean; favorite?: boolean },
) => apiRequest('PUT', `${session(id)}/items/${position}/mark`, MarkResponse, mark);

/** A report on a session item's question, sent to its owner's review. */
export const reportQuestion = (id: string, position: number, kind: string, comment?: string) =>
  apiRequest('POST', `${session(id)}/items/${position}/report`, z.null(), {
    kind,
    comment: comment?.trim() ? comment.trim() : null,
  });

export const startExam = (scope: StudyScope, kind: StudyKind, size: number, timing: ExamTiming) =>
  apiRequest('POST', '/api/study/sessions', SessionResponse, {
    scope,
    kind,
    size,
    mode: 'exam',
    timing,
  });

export const fetchExamState = (id: string) =>
  apiRequest('GET', `${session(id)}/exam`, ExamStateResponse);

export const openExamItem = (id: string, position: number) =>
  apiRequest('POST', `${session(id)}/items/${position}/open`, ItemResponse, {});

export const saveChoice = (id: string, position: number, chosen: string[]) =>
  apiRequest('PUT', `${session(id)}/items/${position}/choice`, ItemResponse, { chosen });

export const flagExamItem = (id: string, position: number, flagged: boolean) =>
  apiRequest('PUT', `${session(id)}/items/${position}/flag`, ItemResponse, { flagged });

export const submitExam = (id: string) =>
  apiRequest('POST', `${session(id)}/submit`, SessionResponse, { confirm: true });

export const fetchAnswerImpact = (questionId: string, answers: readonly string[]) =>
  apiRequest(
    'GET',
    `/api/study/answer-impact?questionId=${questionId}&answers=${answers.join(',')}`,
    AnswerImpactResponse,
  );

/** Invitations the account sent and received (M43, DEC-51). */
export const fetchInvites = () => apiRequest('GET', '/api/study/invites', InviteListResponse);

/** BE-23: `years` keeps the invitation to those book editions; empty is every book. */
export const sendInvite = (
  email: string,
  bankIds: readonly string[],
  days: number,
  years: readonly number[] = [],
) => apiRequest('POST', '/api/study/invites', InviteCreated, { email, bankIds, days, years });

/** Declines or (the owner) withdraws an invitation. */
export const decideInvite = (id: string, decision: 'decline' | 'revoke') =>
  apiRequest('POST', `/api/study/invites/${id}/${decision}`, z.null());

/** Accepts an invitation with the one-time code its owner handed over (M49). */
export const acceptInvite = (id: string, code: string) =>
  apiRequest('POST', `/api/study/invites/${id}/accept`, z.null(), { code });

/** The account's own private notes on a session item's question, owner or invited (BE-1). */
export const fetchItemNotes = (id: string, position: number) =>
  apiRequest('GET', `${session(id)}/items/${position}/notes`, NotesResponse);

export const addItemNote = (id: string, position: number, body: string) =>
  apiRequest('POST', `${session(id)}/items/${position}/notes`, NotesResponse, { body, labels: [] });

const sharedQuestionPath = (bankId: string, id: string) =>
  `/api/study/shared/${encodeURIComponent(bankId)}/questions/${encodeURIComponent(id)}`;

/** One ready question of a bank shared with the learner, read-only and revealed (M43). */
export const fetchSharedQuestion = (bankId: string, id: string) =>
  apiRequest('GET', sharedQuestionPath(bankId, id), ItemResponse);

/** Its pictures, served only where the read-only question shows them. */
export const sharedPictureUrlOf = (bankId: string, id: string) => (mediaId: string) =>
  `${sharedQuestionPath(bankId, id)}/pictures/${mediaId}`;

/** The learner's own notes on it (BE-1), never the owner's. */
export const fetchSharedNotes = (bankId: string, id: string) =>
  apiRequest('GET', `${sharedQuestionPath(bankId, id)}/notes`, NotesResponse);
