import type { SessionResponse } from '../../../../contracts/study.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';

/**
 * A Smart Mix session's real composition (FR-14-002): how many new, weak and due questions it
 * actually held, never the shares that were asked for. Nothing for any other session.
 */
export function MixComposition({ session }: { session: SessionResponse }) {
  const { t } = useI18n();
  if (!session.mix) return null;
  return <p className="x-hint">{fill(t('xr.gaps6.mix'), session.mix)}</p>;
}
