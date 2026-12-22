import { useI18n } from '../../../platform/i18n/i18n.js';
import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import type { QuestionResponse } from '../../../../contracts/questions.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { ConfirmDialog } from '../../../design-system/components/xr/core/Confirm.js';
import { Badge, InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { Ban, Trash2, Undo2 } from '../../../design-system/components/xr/core/icons.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { fill } from '../../../platform/i18n/fill.js';
import { decide, deleteQuestion, fetchDeletionImpact } from '../../review/api.js';
import type { Editor } from './use-editor.js';

/** Hiding keeps the question and its history; a hidden one comes back to review (FR-09-004). */
const hideOrBack = (q: QuestionResponse) => (q.status === 'excluded' ? 'restore' : 'exclude');

/** What deleting for good takes with it, counted by the server before the owner confirms. */
function DeleteDialog(props: { q: QuestionResponse; open: boolean; onClose(): void }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { q } = props;
  const { state } = useQuery(useCallback(() => fetchDeletionImpact(q.id), [q.id]));
  const remove = useAction(async () => {
    await deleteQuestion(q.id);
    void navigate(`/banks/${q.bankId}`);
  });
  const impact = state.status === 'ready' ? state.data : null;
  return (
    <>
      {remove.error && <InlineStatus tone="danger">{t(remove.error)}</InlineStatus>}
      <ConfirmDialog
        open={props.open}
        title={fill(t('xr.g5.del.title'), { n: q.number })}
        confirm={t('xr.g5.del.confirm')}
        cancel={t('xr.g5.del.keep')}
        tone="danger"
        disabled={!impact || remove.busy}
        onConfirm={() => void remove.run()}
        onClose={props.onClose}
      >
        <p>{impact ? fill(t('xr.g5.del.body'), { ...impact }) : t('common.loading')}</p>
        <p>{t('xr.g5.del.instead')}</p>
      </ConfirmDialog>
    </>
  );
}

/**
 * Where the question stands, hiding it from study or bringing it back (FR-09-004), and deleting
 * it for good, apart from hiding, with what goes with it counted first (FR-09-007).
 */
export function EditorStatus({ ed }: { ed: Editor }) {
  const { t } = useI18n();
  const [deleting, setDeleting] = useState(false);
  const decision = hideOrBack(ed.q);
  const act = useAction(async () =>
    ed.replace(await decide(ed.q.id, decision), t(`xr.g5.status.done.${decision}`)),
  );
  return (
    <PageSection title={t('xr.g5.status.title')}>
      <p>
        <Badge>{t(`xr.g5.status.${ed.q.status}`)}</Badge>
      </p>
      <p className="x-hint">{t(`xr.g5.status.${decision}.what`)}</p>
      <div className="x-actions">
        <Button
          icon={decision === 'restore' ? Undo2 : Ban}
          disabled={act.busy}
          onClick={() => void act.run()}
        >
          {t(`xr.g5.status.${decision}`)}
        </Button>
        <Button variant="danger" icon={Trash2} onClick={() => setDeleting(true)}>
          {t('xr.g5.del.open')}
        </Button>
      </div>
      {act.error && <InlineStatus tone="danger">{t(act.error)}</InlineStatus>}
      <DeleteDialog q={ed.q} open={deleting} onClose={() => setDeleting(false)} />
    </PageSection>
  );
}
