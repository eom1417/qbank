import type { ImportResponse } from '../../../contracts/sources.js';
import { MutedText } from '../../design-system/index.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { enhanceWords } from './enhance-words.js';

/** Which model played each role in this job, and what it improved. */
export function AiUsed({ ai }: { ai: ImportResponse['ai'] }) {
  const { t } = useI18n();
  if (!ai) return null;
  const name = (model: string | undefined) => (
    <bdi>{model ?? ai.model ?? t('ai.model.default')}</bdi>
  );
  const improvements = enhanceWords(ai.enhance, t);
  return (
    <>
      <MutedText>
        {t('triage.role.improver')}: {name(ai.models.improver)} · {t('triage.role.solvers')}:{' '}
        {name(ai.models.first)} + {name(ai.models.second)} · {t('triage.role.judge')}:{' '}
        {name(ai.models.judge)}
      </MutedText>
      <MutedText>
        {t('enhance.title')}: {improvements.length > 0 ? improvements.join('، ') : '—'}
      </MutedText>
    </>
  );
}
