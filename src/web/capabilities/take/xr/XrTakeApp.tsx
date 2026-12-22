import type { ReactNode } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import { TriangleExclamationPoint } from '../../../design-system/components/xr/core/icons.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { TakePage, type TakeViews } from '../take-page.js';
import { TakeOutcome } from './TakeOutcome.js';
import { TakeStart } from './TakeStart.js';

/** A page of its own: no account, no app navigation; only the language can change. */
function TakeFrame({ children }: { children: ReactNode }) {
  const { t, locale, setLocale } = useI18n();
  return (
    <main className="x-take">
      <Button
        size="compact"
        variant="quiet"
        onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')}
      >
        {t('shell.language')}
      </Button>
      {children}
    </main>
  );
}

/** The link could not be read: the reason in the server's words, and a retry. */
function Failed({ error, retry }: { error: MessageKey; retry(): void }) {
  const { t } = useI18n();
  return (
    <EmptyState
      icon={TriangleExclamationPoint}
      title={t(error)}
      action={<Button onClick={retry}>{t('take.retry')}</Button>}
    />
  );
}

const XR: TakeViews = {
  Frame: TakeFrame,
  Failed,
  Loading: () => <div aria-busy="true" />,
  Landing: TakeStart,
  Result: TakeOutcome,
};

/**
 * The page behind a shared exam or practice link, `/t/:token` (S-21, S-27), in the new look:
 * anyone with the link opens it with no account, sees the rules, and answers under the share's
 * policy. Attempt limits, timing and what the result reveals are all the server's.
 */
export function XrTakeApp() {
  return <TakePage views={XR} />;
}
