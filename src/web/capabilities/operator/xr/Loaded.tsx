import type { ReactNode } from 'react';
import { ProgressUnknown } from '../../../design-system/components/xr/core/Feedback.js';
import type { QueryState } from '../../../platform/api/use-query.js';
import { useI18n } from '../../../platform/i18n/i18n.js';

/** A panel's server data: loading without a number, the server's own error, or the content. */
export function Loaded<T>(props: { state: QueryState<T>; children(data: T): ReactNode }) {
  const { t } = useI18n();
  const { state } = props;
  if (state.status === 'loading') return <ProgressUnknown label={t('common.loading')} />;
  if (state.status === 'error')
    return (
      <p className="x-field-error" role="alert">
        {t(state.error)}
      </p>
    );
  return props.children(state.data);
}
