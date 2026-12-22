import { createContext, useContext, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import { TriangleExclamationPoint } from '../../../design-system/components/xr/core/icons.js';
import { useXrText } from '../../../design-system/components/xr/i18n/text.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { ReadingWorkspace, type Reading } from '../../study/StudyWorkspaceScreen.js';
import { TakePage, type Attempt, type TakeViews } from '../take-page.js';
import { useTakeSession } from './take-session.js';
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

/** The reading preferences of the page, for the workspace the attempt runs in. */
const ReadingContext = createContext<Reading | null>(null);

/** The attempt fills the page, as a study session does: no frame around it. */
function Bare({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

/**
 * The attempt in the same workspace as study (C-9): the question, answers, map and clock, under
 * the share's rules. Leaving keeps the attempt: the link resumes it on this device.
 */
function WorkspaceAttempt({ attempt }: { attempt: Attempt }) {
  const t = useXrText();
  const reading = useContext(ReadingContext);
  const navigate = useNavigate();
  const session = useTakeSession(attempt, t('save.markFailed'));
  if (!reading) throw new Error('WorkspaceAttempt outside XrTakeApp');
  return <ReadingWorkspace session={session} reading={reading} onExit={() => void navigate('/')} />;
}

const XR: TakeViews = {
  Frame: TakeFrame,
  AttemptFrame: Bare,
  Attempt: WorkspaceAttempt,
  Failed,
  Loading: () => <div aria-busy="true" />,
  Landing: TakeStart,
  Result: TakeOutcome,
};

/**
 * The page behind a shared exam or practice link, `/t/:token` (S-21, S-27), in the new look:
 * anyone with the link opens it with no account, sees the rules, and answers under the share's
 * policy in the study workspace. Attempt limits, timing and what the result reveals are all the
 * server's. `reading` is the new experience's reading preferences (inside its root).
 */
export function XrTakeApp({ reading }: { reading: Reading }) {
  return (
    <ReadingContext.Provider value={reading}>
      <TakePage views={XR} />
    </ReadingContext.Provider>
  );
}
