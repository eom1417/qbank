import type { ReactNode } from 'react';
import { Alert, Button, MutedText, NarrowColumn, PageShell } from '../../design-system/index.js';
import { useI18n, type MessageKey } from '../../platform/i18n/i18n.js';
import { TakeLanding } from './TakeLanding.js';
import { TakeExam } from './TakeExam.js';
import { TakeResult } from './TakeResult.js';
import { TakePage, type TakeViews } from './take-page.js';

/** A standalone page: no account, no app navigation, only the language switch. */
function TakeFrame({ children }: { children: ReactNode }) {
  const { t, locale, setLocale } = useI18n();
  return (
    <PageShell
      brand={<span>{t('app.name')}</span>}
      actions={
        <Button variant="ghost" onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')}>
          {t('shell.language')}
        </Button>
      }
    >
      <NarrowColumn>{children}</NarrowColumn>
    </PageShell>
  );
}

function Failed({ error, retry }: { error: MessageKey; retry(): void }) {
  const { t } = useI18n();
  return (
    <>
      <Alert tone="error">{t(error)}</Alert>
      <Button variant="secondary" onClick={retry}>
        {t('take.retry')}
      </Button>
    </>
  );
}

function Loading() {
  const { t } = useI18n();
  return <MutedText>{t('common.loading')}</MutedText>;
}

const CLASSIC: TakeViews = {
  Frame: TakeFrame,
  AttemptFrame: TakeFrame,
  Attempt: TakeExam,
  Failed,
  Loading,
  Landing: TakeLanding,
  Result: TakeResult,
};

/** The shared-link page in the classic look (M30, DEC-39). */
export function TakeApp() {
  return <TakePage views={CLASSIC} />;
}
