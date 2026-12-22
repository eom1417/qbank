import { BrowseResponse, BulkMarkResponse, type BrowseRequest } from '../../../contracts/browse.js';
import { MarkResponse, MasteryResponse } from '../../../contracts/study.js';
import { AttemptsResponse } from '../../../contracts/study-attempts.js';
import { apiRequest } from '../../platform/api/client.js';

type Mark = { flagged?: boolean; favorite?: boolean };

/** One page of the question browser and how many match in all (S-07). */
export const browseQuestions = (request: BrowseRequest) =>
  apiRequest('POST', '/api/search/browse', BrowseResponse, request);

/** The owner's flag or favourite on the chosen questions at once. */
export const markQuestions = (questionIds: readonly string[], mark: Mark) =>
  apiRequest('POST', '/api/questions/marks', BulkMarkResponse, {
    questionIds: [...questionIds],
    ...mark,
  });

const markPath = (id: string) => `/api/questions/${encodeURIComponent(id)}/mark`;

/** The owner's own flag and favourite on one question (S-08). */
export const fetchQuestionMark = (id: string) => apiRequest('GET', markPath(id), MarkResponse);

export const setQuestionMark = (id: string, mark: Mark) =>
  apiRequest('PUT', markPath(id), MarkResponse, mark);

/** The learner's own record on one question: level, attempts and when it is due again (M11). */
export const fetchMastery = (id: string) =>
  apiRequest('GET', `/api/study/questions/${encodeURIComponent(id)}/mastery`, MasteryResponse);

/** The learner's latest attempts at one question, each with its session (S-08). */
export const fetchAttempts = (id: string) =>
  apiRequest('GET', `/api/study/questions/${encodeURIComponent(id)}/attempts`, AttemptsResponse);
