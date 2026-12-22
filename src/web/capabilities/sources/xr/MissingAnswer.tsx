import { Button } from '../../../design-system/components/xr/core/Button.js';
import {
  InlineStatus,
  ProgressUnknown,
} from '../../../design-system/components/xr/core/Feedback.js';
import { Sparkles } from '../../../design-system/components/xr/core/icons.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import type { SourceJob } from './use-source-job.js';

/**
 * Missing answer: an optional suggestion from the owner's own provider, asked for this book's
 * questions without a printed key (DEC-47). It comes back as a suggestion with its AI badge and
 * is never the key until the owner accepts it.
 */
export function MissingAnswer({ jobs }: { jobs: SourceJob }) {
  const { t } = useI18n();
  const { provider, start } = jobs;
  if (!provider || !jobs.allows('missing-answer'))
    return <p className="x-hint">{t('xr.imp.ma.off')}</p>;
  if (start.busy) return <ProgressUnknown label={fill(t('xr.imp.ma.asking'), { provider })} />;
  return (
    <div className="x-actions">
      <Button size="compact" icon={Sparkles} onClick={() => void start.run(jobs.findAnswer)}>
        {fill(t('xr.imp.ma.ask'), { provider })}
      </Button>
      {start.error ? (
        <InlineStatus tone="danger">{t('xr.imp.ma.failed')}</InlineStatus>
      ) : (
        <span className="x-hint">{t('xr.imp.ma.sends')}</span>
      )}
    </div>
  );
}
