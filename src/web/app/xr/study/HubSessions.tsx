import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { SessionResponse } from '../../../../contracts/study.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { ConfirmDialog } from '../../../design-system/components/xr/core/Confirm.js';
import {
  DataTable,
  EmptyState,
  type Column,
} from '../../../design-system/components/xr/core/Data.js';
import { ProgressBar } from '../../../design-system/components/xr/core/Feedback.js';
import { BookOpen, Plus } from '../../../design-system/components/xr/core/icons.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { finishStudy, submitExam } from '../../../capabilities/study/api.js';
import { useXrFormat } from '../../../capabilities/study/xr/format.js';
import { ActionError } from '../../../capabilities/study/xr/ScreenState.js';
import { sessionPath, sessionTitle } from '../../../capabilities/study/xr/session-title.js';

type T = ReturnType<typeof useI18n>['t'];
type Fmt = ReturnType<typeof useXrFormat>;

interface Handlers {
  open(s: SessionResponse): void;
  abandon(s: SessionResponse): void;
}

function activeColumns(t: T, f: Fmt, on: Handlers): Column<SessionResponse>[] {
  const where = (s: SessionResponse) => {
    const label = fill(t('xr.hub.where'), { n: s.position + 1, total: s.total });
    return <ProgressBar value={s.position + 1} max={s.total} label={label} />;
  };
  const actions = (s: SessionResponse) => (
    <div className="x-cell-actions">
      <Button size="compact" variant="primary" onClick={() => on.open(s)}>
        {t('xr.hub.resume')}
      </Button>
      <Button size="compact" variant="quiet" onClick={() => on.abandon(s)}>
        {t('xr.hub.abandon')}
      </Button>
    </div>
  );
  return [
    {
      key: 'title',
      label: t('xr.hub.col.session'),
      render: (s) => (
        <a href={sessionPath(s.mode, s.id)}>
          <bdi>{sessionTitle(t, s.mode, s.kind)}</bdi>
        </a>
      ),
    },
    { key: 'where', label: t('xr.hub.col.where'), render: where },
    {
      key: 'started',
      label: t('xr.hub.col.started'),
      secondary: true,
      render: (s) => f.date(s.createdAt),
    },
    { key: 'act', label: t('xr.hub.col.actions'), render: actions },
  ];
}

/** Ends a session as it stands: Tutor finishes, an exam is submitted with what was saved. */
const abandonSession = (s: SessionResponse) =>
  s.mode === 'exam' ? submitExam(s.id) : finishStudy(s.id);

function NoActive() {
  const { t } = useI18n();
  const navigate = useNavigate();
  return (
    <EmptyState
      icon={BookOpen}
      title={t('xr.hub.active.none')}
      body={t('xr.hub.active.none.about')}
      action={
        <Button variant="primary" icon={Plus} onClick={() => void navigate('/study')}>
          {t('xr.hub.start')}
        </Button>
      }
    />
  );
}

/** Sessions left unfinished: resume at the question left, or abandon after a confirmation. */
export function ActiveSessions(props: { sessions: readonly SessionResponse[]; changed(): void }) {
  const { t } = useI18n();
  const f = useXrFormat();
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState<SessionResponse | null>(null);
  const abandon = useAction(async (s: SessionResponse) => {
    await abandonSession(s);
    props.changed();
  });
  if (props.sessions.length === 0) return <NoActive />;
  const columns = activeColumns(t, f, {
    open: (s) => void navigate(sessionPath(s.mode, s.id)),
    abandon: setLeaving,
  });
  return (
    <>
      <ActionError error={abandon.error} />
      <DataTable
        caption={t('xr.hub.active.caption')}
        columns={columns}
        rows={props.sessions}
        rowKey={(s) => s.id}
      />
      <ConfirmDialog
        open={leaving !== null}
        title={t('xr.hub.abandon.title')}
        confirm={t('xr.hub.abandon.confirm')}
        cancel={t('xr.hub.abandon.keep')}
        tone="danger"
        onConfirm={() => leaving && void abandon.run(leaving)}
        onClose={() => setLeaving(null)}
      >
        <p>{t('xr.hub.abandon.about')}</p>
      </ConfirmDialog>
    </>
  );
}
