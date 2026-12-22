import { useState } from 'react';
import type { EditQuestionRequest, QuestionResponse } from '../../../contracts/questions.js';

type Changes = Pick<
  EditQuestionRequest,
  'chapterId' | 'topicId' | 'tagIds' | 'difficulty' | 'examYear'
>;

/** Where the question belongs and how hard the owner says it is, as the editor holds them. */
export interface Place {
  chapterId: string;
  topicId: string;
  tagIds: string[];
  /** The owner's own level ('1'…'5'), or '' when none is set. */
  difficulty: string;
  /** D8: the year of the exam the question appeared in, apart from the book's edition year. */
  examYear: string;
}

const sameSet = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id) => b.includes(id));

/** The saved place of a question; an inferred difficulty is not the owner's, so it is ''. */
export const placeOf = (question: QuestionResponse): Place => ({
  chapterId: question.chapterId ?? '',
  topicId: question.topicId ?? '',
  tagIds: question.tags.map((tag) => tag.id),
  difficulty: question.difficulty.kind === 'manual' ? String(question.difficulty.value) : '',
  examYear: question.examYear === null ? '' : String(question.examYear),
});

/** The exam year when the owner changed it; empty clears it. */
function examYearChange(typed: string, saved: string): Pick<EditQuestionRequest, 'examYear'> {
  const year = typed.trim();
  if (year === saved) return {};
  return { examYear: year ? Number(year) : null };
}

/**
 * Where the question belongs and how hard it is (FR-03-003, FR-11-003…005). Only what the owner
 * changed is sent: an untouched place stays `suggested`, an untouched difficulty stays inferred.
 */
export function placeChanges(question: QuestionResponse, place: Place): Changes {
  const saved = placeOf(question);
  const moved = place.chapterId !== saved.chapterId || place.topicId !== saved.topicId;
  return {
    ...(moved ? { chapterId: place.chapterId || null, topicId: place.topicId || null } : {}),
    ...(sameSet(place.tagIds, saved.tagIds) ? {} : { tagIds: place.tagIds }),
    ...(place.difficulty !== saved.difficulty
      ? { difficulty: place.difficulty ? Number(place.difficulty) : null }
      : {}),
    ...examYearChange(place.examYear, saved.examYear),
  };
}

/** A new chapter clears the topic, which belongs to the chapter. */
export const withChapter = (place: Place, chapterId: string): Place => ({
  ...place,
  chapterId,
  topicId: '',
});

/** The tag set with one tag added or taken off. */
export const withTag = (place: Place, id: string): Place => ({
  ...place,
  tagIds: place.tagIds.includes(id) ? place.tagIds.filter((t) => t !== id) : [...place.tagIds, id],
});

/** The classic form's working copy of the place (see `useClassification`). */
export type Classification = ReturnType<typeof useClassification>;

/** The classic form's working copy of the place, built on the shared rules above. */
export function useClassification(question: QuestionResponse) {
  const [place, setPlace] = useState(() => placeOf(question));
  return {
    ...place,
    setChapterId: (id: string) => setPlace((p) => withChapter(p, id)),
    setTopicId: (topicId: string) => setPlace((p) => ({ ...p, topicId })),
    toggleTag: (id: string) => setPlace((p) => withTag(p, id)),
    setDifficulty: (difficulty: string) => setPlace((p) => ({ ...p, difficulty })),
    setExamYear: (examYear: string) => setPlace((p) => ({ ...p, examYear })),
    changes: () => placeChanges(question, place),
  };
}
