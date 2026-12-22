import { useNavigate, useParams, useSearchParams } from 'react-router';
import { useXrText } from '../../design-system/components/xr/i18n/text.js';
import type { MapFilter } from '../../design-system/components/xr/study/map-model.js';
import type { StudySession } from '../../design-system/components/xr/study/session.js';
import { Workspace } from '../../design-system/components/xr/study/Workspace.js';
import type { ReadingPrefs } from '../../design-system/components/xr/study/StudyDialogs.js';
import { useExamSession } from './engine/exam-session.js';
import { useTutorSession, type Refused } from './engine/tutor-session.js';
import { Missing } from './xr/ScreenState.js';

export interface Reading {
  prefs: ReadingPrefs;
  onPrefs(prefs: ReadingPrefs): void;
}

/** The results' "Review incorrect" and "Review flagged" open the map on those (S-14). */
const FILTERS: Readonly<Record<string, MapFilter>> = { incorrect: 'incorrect', flagged: 'marked' };

/** The workspace on a session once it has loaded, with the reader's preferences. */
export function ReadingWorkspace(props: {
  session: StudySession | null;
  reading: Reading;
  onExit(): void;
  startFilter?: MapFilter | undefined;
}) {
  const { session, reading } = props;
  if (!session) return <div className="x-ws" aria-busy="true" />;
  return (
    <Workspace
      session={session}
      prefs={reading.prefs}
      onPrefs={reading.onPrefs}
      onExit={props.onExit}
      startFilter={props.startFilter}
    />
  );
}

/** Where leaving goes: a finished session to its results, a running one to the sessions list. */
export const exitOf = (id: string, finished: boolean) =>
  finished ? `/study/sessions/${id}/summary` : '/study/history?tab=active';

function Loaded(props: { id: string; session: StudySession | Refused | null; reading: Reading }) {
  const { id, session, reading } = props;
  const navigate = useNavigate();
  const filter = useSearchParams()[0].get('filter');
  if (session && 'refused' in session)
    return (
      <main>
        <Missing error={session.refused} />
      </main>
    );
  return (
    <ReadingWorkspace
      session={session}
      reading={reading}
      onExit={() => void navigate(exitOf(id, session?.rules.review === true))}
      startFilter={filter ? FILTERS[filter] : undefined}
    />
  );
}

interface FlowProps {
  id: string;
  at: number | null;
  reading: Reading;
}

function Tutor({ id, at, reading }: FlowProps) {
  const t = useXrText();
  return (
    <Loaded id={id} session={useTutorSession(id, t('save.markFailed'), at)} reading={reading} />
  );
}

function Exam({ id, at, reading }: FlowProps) {
  const t = useXrText();
  return (
    <Loaded id={id} session={useExamSession(id, t('save.markFailed'), at)} reading={reading} />
  );
}

/** `?at=<position>`: the question a result row asked to open (S-14); anything else is ignored. */
export function atOf(value: string | null): number | null {
  const n = value === null || value.trim() === '' ? NaN : Number(value);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

/** The study workspace on a real session (S-12): Tutor, or an exam under its server rules. */
export function StudyWorkspaceScreen({
  mode,
  reading,
}: {
  mode: 'tutor' | 'exam';
  reading: Reading;
}) {
  const id = useParams()['id'] ?? '';
  const at = atOf(useSearchParams()[0].get('at'));
  const Flow = mode === 'tutor' ? Tutor : Exam;
  return <Flow key={`${id}:${at}`} id={id} at={at} reading={reading} />;
}
