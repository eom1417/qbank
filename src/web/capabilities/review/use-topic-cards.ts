import { useCallback } from 'react';
import type { SavedStudyNote } from '../../../contracts/questions.js';
import { useQuery } from '../../platform/api/use-query.js';
import { fetchTopicCards } from './api.js';

/** A bank's topic cards (DEC-34): the questions that cannot be answered as printed. */
export const useTopicCards = (bankId: string) =>
  useQuery(useCallback(() => fetchTopicCards(bankId), [bankId])).state;

/** Each option of a note as one line: its letter, then why it is right or wrong. */
export const noteOptionLines = (note: SavedStudyNote): string[] =>
  note.options.map((option) => `${option.letter}: ${option.why}`);
