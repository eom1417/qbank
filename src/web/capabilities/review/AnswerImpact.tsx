import { Alert } from '../../design-system/index.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { useAnswerImpact } from './use-answer-impact.js';

/**
 * Before a changed key is saved, what it means for past answers (UI-11, FR-07-007, JY-15): how
 * many there are, and how many would differ; they keep the result they were graded with.
 */
export function AnswerImpact({
  questionId,
  answers,
  changed,
}: {
  questionId: string;
  answers: readonly string[];
  changed: boolean;
}) {
  const { t } = useI18n();
  const impact = useAnswerImpact(questionId, answers, changed);
  if (!impact) return null;
  return (
    <Alert tone="info">
      {t('exam.impact')} {impact.attempts} {t('exam.impact.attempts')} {impact.sessions}{' '}
      {t('exam.impact.sessions')}. {impact.wouldChange} {t('exam.impact.change')}
    </Alert>
  );
}
