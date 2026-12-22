import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { TriangleExclamationPoint } from '../../../design-system/components/xr/core/icons.js';
import type { MessageKey } from '../../../platform/i18n/i18n.js';
import { useI18n } from '../../../platform/i18n/i18n.js';

/** The server's own reason a request failed, said once; nothing when it did not. */
export function Problem({ error }: { error: MessageKey | null | undefined }) {
  const { t } = useI18n();
  if (!error) return null;
  return (
    <Callout icon={TriangleExclamationPoint} tone="warning">
      {t(error)}
    </Callout>
  );
}
