import { useNavigate } from 'react-router';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Sparkles } from '../../../design-system/components/xr/core/icons.js';
import { useI18n } from '../../../platform/i18n/i18n.js';

/**
 * Classification suggestions from the learner's AI, for a classification's detail. AI is off by
 * default and the app has no on-demand classification request: suggestions come only from an
 * import with classification turned on (DEC-54 §9). The real state is said, nothing is invented.
 */
export function AiSuggestions() {
  const { t } = useI18n();
  const navigate = useNavigate();
  return (
    <div className="x-actions">
      <span className="x-hint">{t('xr.ai.off')}</span>
      <Button icon={Sparkles} onClick={() => void navigate('/settings/providers')}>
        {t('xr.ai.settings')}
      </Button>
    </div>
  );
}
