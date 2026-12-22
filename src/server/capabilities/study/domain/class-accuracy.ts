import type { Rate } from '../../../../contracts/analytics.js';
import { accuracy } from './metrics.js';

/**
 * Accuracy by system or main category (S-19): an answer counts in each class its question
 * carries, answers on questions with none are "unclassified", and a group with fewer answers
 * than the minimum folds into "other" so no figure stands on one or two answers (DEC-08).
 * Weakest first.
 */

export const GROUP_MINIMUM = 5;
/** One session has few answers per group, so its groups stand from three (S-14). */
export const SESSION_GROUP_MINIMUM = 3;

export interface GradedAnswer {
  questionId: string;
  correct: boolean;
}

export interface ClassTag {
  questionId: string;
  tagId: string;
  name: string;
}

export interface ClassAccuracy {
  id: string | null;
  group: 'tag' | 'other' | 'unclassified';
  name: string | null;
  accuracy: Rate;
}

interface Group {
  id: string | null;
  name: string | null;
  answers: GradedAnswer[];
}

const rateOf = (answers: readonly GradedAnswer[]) =>
  accuracy(answers.filter((a) => a.correct).length, answers.length);

function groupsOf(answers: readonly GradedAnswer[], tags: readonly ClassTag[]) {
  const tagsOf = new Map<string, ClassTag[]>();
  for (const tag of tags) tagsOf.set(tag.questionId, [...(tagsOf.get(tag.questionId) ?? []), tag]);
  const groups = new Map<string, Group>();
  const add = (key: string, id: string | null, name: string | null, answer: GradedAnswer) => {
    const group = groups.get(key) ?? { id, name, answers: [] };
    group.answers.push(answer);
    groups.set(key, group);
  };
  for (const answer of answers) {
    const own = tagsOf.get(answer.questionId) ?? [];
    if (own.length === 0) add('', null, null, answer);
    for (const tag of own) add(tag.tagId, tag.tagId, tag.name, answer);
  }
  return [...groups.values()];
}

const weakestFirst = (a: ClassAccuracy, b: ClassAccuracy) =>
  a.accuracy.part / a.accuracy.whole - b.accuracy.part / b.accuracy.whole ||
  b.accuracy.whole - a.accuracy.whole;

export function accuracyByClass(
  answers: readonly GradedAnswer[],
  tags: readonly ClassTag[],
  minimum = GROUP_MINIMUM,
): ClassAccuracy[] {
  const shown: ClassAccuracy[] = [];
  const small = new Set<GradedAnswer>();
  for (const group of groupsOf(answers, tags)) {
    if (group.answers.length < minimum) group.answers.forEach((a) => small.add(a));
    else
      shown.push({
        id: group.id,
        group: group.id === null ? 'unclassified' : 'tag',
        name: group.name,
        accuracy: rateOf(group.answers),
      });
  }
  if (small.size > 0)
    shown.push({ id: null, group: 'other', name: null, accuracy: rateOf([...small]) });
  return shown.sort(weakestFirst);
}
