import { useEffect, useState } from 'react';
import type { AnswerImpactResponse } from '../../../contracts/study.js';
import { fetchAnswerImpact } from '../study/api.js';

/**
 * Before a changed key is saved, what it means for past answers (FR-07-007, JY-15): how many
 * there are and how many would differ. Null while the key is unchanged, unknown or never used.
 */
export function useAnswerImpact(questionId: string, answers: readonly string[], changed: boolean) {
  const [impact, setImpact] = useState<AnswerImpactResponse | null>(null);
  const key = answers.join(',');
  useEffect(() => {
    let active = true;
    if (changed && key !== '')
      fetchAnswerImpact(questionId, key.split(',')).then(
        (r) => active && setImpact(r),
        () => undefined,
      );
    return () => {
      active = false;
    };
  }, [questionId, key, changed]);
  if (!changed || key === '' || !impact || impact.attempts === 0) return null;
  return impact;
}
