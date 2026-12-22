import { useNavigate, useParams, useSearchParams } from 'react-router';
import { useXrText } from '../../design-system/components/xr/i18n/text.js';
import type { MapFilter } from '../../design-system/components/xr/study/map-model.js';
import type { StudySession } from '../../design-system/components/xr/study/session.js';
import { Workspace } from '../../design-system/components/xr/study/Workspace.js';
import type { ReadingPrefs } from '../../design-system/components/xr/study/StudyDialogs.js';
import { useExamSession } from './engine/exam-session.js';
import { useTutorSession } from './engine/tutor-session.js';

export interface Reading {
  prefs: ReadingPrefs;
  onPrefs(prefs: ReadingPrefs): void;
}

/** The results' "Review incorrect" and "Review flagged" open the map on those (S-14). */
const FILTERS: Readonly<Record<string, MapFilter>> = { incorrect: 'incorrect', flagged: 'marked' };

function Loaded({ session, reading }: { session: StudySession | null; reading: Reading }) {
  const navigate = useNavigate();
  const filter = useSearchParams()[0].get('filter');
  if (!session) return <div className="x-ws" aria-busy="true" />;
  return (
    <Workspace
      session={session}
      prefs={reading.prefs}
      onPrefs={reading.onPrefs}
      onExit={() => void navigate('/study')}
      startFilter={filter ? FILTERS[filter] : undefined}
    />
  );
}

function Tutor({ id, reading }: { id: string; reading: Reading }) {
  const t = useXrText();
  return <Loaded session={useTutorSession(id, t('save.markFailed'))} reading={reading} />;
}

function Exam({ id, reading }: { id: string; reading: Reading }) {
  const t = useXrText();
  return <Loaded session={useExamSession(id, t('save.markFailed'))} reading={reading} />;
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
  const Flow = mode === 'tutor' ? Tutor : Exam;
  return <Flow key={id} id={id} reading={reading} />;
}
