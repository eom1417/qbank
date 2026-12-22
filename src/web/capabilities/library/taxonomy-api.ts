import { z } from 'zod';
import {
  ChapterResponse,
  TagCountsResponse,
  TagListResponse,
  TagQuestionsResponse,
  TagResponse,
  TaxonomyResponse,
  TopicResponse,
  type CreateTagRequest,
  type TagQuestionsRequest,
  type UpdateTagRequest,
} from '../../../contracts/library.js';
import { apiRequest } from '../../platform/api/client.js';
import { bankPath } from './api.js';

/** Chapters, topics and tags (FR-03-003, FR-11-004). */
export const fetchTaxonomy = (bankId: string) =>
  apiRequest('GET', `${bankPath(bankId)}/taxonomy`, TaxonomyResponse);

export const addChapter = (bankId: string, name: string) =>
  apiRequest('POST', `${bankPath(bankId)}/chapters`, ChapterResponse, { name });

export const addTopic = (chapterId: string, name: string) =>
  apiRequest('POST', `/api/chapters/${chapterId}/topics`, TopicResponse, { name });

type Named = 'chapters' | 'topics' | 'tags';

export const renameNamed = (kind: Named, id: string, name: string) =>
  apiRequest('PATCH', `/api/${kind}/${id}`, z.null(), { name });

export const deleteNamed = (kind: Named, id: string) =>
  apiRequest('DELETE', `/api/${kind}/${id}`, z.null());

export const fetchTags = () => apiRequest('GET', '/api/tags', TagListResponse);

/** Each classification's number of questions, and how many have none (S-09). */
export const fetchTagCounts = () => apiRequest('GET', '/api/tags/counts', TagCountsResponse);

export const createTag = (input: CreateTagRequest) =>
  apiRequest('POST', '/api/tags', TagResponse, input);

/** A classification's level, parents, other names or name (M51). */
export const updateTag = (id: string, changes: UpdateTagRequest) =>
  apiRequest('PATCH', `/api/tags/${id}`, z.null(), changes);

export const mergeTag = (id: string, intoId: string) =>
  apiRequest('POST', `/api/tags/${id}/merge`, z.null(), { intoId });

/** Puts the classification on many questions, or takes it off, in one step. */
export const assignTag = (id: string, change: TagQuestionsRequest) =>
  apiRequest('POST', `/api/tags/${id}/questions`, TagQuestionsResponse, change);
