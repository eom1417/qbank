import { useLocation } from 'react-router';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { googleError, googleStartUrl, safeNext } from '../google.js';

/**
 * «Continue with Google» on a Google-only server (DEC-42): a full-page move to the server's start
 * route, never a fetch. Sign-up keeps it off until the terms are accepted and sends that along.
 * When the server sent the browser back with a reason, the reason is shown above it.
 */
export function GoogleWay({ acceptTerms, disabled }: { acceptTerms: boolean; disabled?: boolean }) {
  const { t } = useI18n();
  const { search } = useLocation();
  const error = googleError(search);
  const next = safeNext(new URLSearchParams(search).get('next'));
  return (
    <>
      {error && (
        <p className="x-field-error" role="alert">
          {t(`auth.google.error.${error}`)}
        </p>
      )}
      <Button
        variant="primary"
        disabled={disabled}
        onClick={() => window.location.assign(googleStartUrl(next, acceptTerms))}
      >
        {t('xr.auth.google')}
      </Button>
    </>
  );
}
