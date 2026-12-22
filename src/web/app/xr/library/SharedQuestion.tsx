import { useCallback } from 'react';
import { useParams } from 'react-router';
import type { ItemResponse } from '../../../../contracts/study.js';
import { Problem } from '../../../capabilities/library/xr/Problem.js';
import type { SharedBank } from '../../../capabilities/library/xr/SharedBanks.js';
import {
  fetchSharedNotes,
  fetchSharedQuestion,
  sharedPictureUrlOf,
} from '../../../capabilities/study/api.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Flag, Play, Star } from '../../../design-system/components/xr/core/icons.js';
import {
  PageHeader,
  PageSection,
  Row,
  Rows,
} from '../../../design-system/components/xr/shell/AppShell.js';
import { QuestionBody } from '../../../design-system/components/xr/study/QuestionBody.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { usePrintedNumber } from '../../../platform/i18n/printed-number.js';
import { Attempts, NoteList } from './DetailSide.js';
import { readOnlyItem } from './read-only-session.js';
import { SharedGate } from './SharedGate.js';
import { useSharedStudy } from './use-shared-study.js';

/** The learner's own marks and notes, read here; they are changed while studying (BE-1). */
function OwnMarks({ bankId, item }: { bankId: string; item: ItemResponse }) {
  const { t } = useI18n();
  const id = item.questionId ?? '';
  const load = useCallback(() => fetchSharedNotes(bankId, id), [bankId, id]);
  const { state } = useQuery(load);
  const marked = item.flagged || item.favorite;
  return (
    <PageSection title={t('xr.q.myMarks')}>
      {marked && (
        <Rows label={t('xr.q.myMarks')}>
          {item.flagged && <Row icon={Flag} title={t('xr.q.flagged')} />}
          {item.favorite && <Row icon={Star} title={t('xr.q.favourite')} />}
        </Rows>
      )}
      <NoteList notes={state.status === 'ready' ? state.data.notes : []} />
    </PageSection>
  );
}

function Detail({ bank, item }: { bank: SharedBank; item: ItemResponse }) {
  const { t } = useI18n();
  const id = item.questionId ?? '';
  const study = useSharedStudy(bank.id);
  const printed = usePrintedNumber();
  const number = item.provenance?.number;
  const title = number === undefined ? bank.name : `${bank.name} · ${printed(number)}`;
  const actions = (
    <Button
      variant="primary"
      icon={Play}
      disabled={study.busy}
      onClick={() => void study.run([id], 1)}
    >
      {t('xr.q.study')}
    </Button>
  );
  const session = readOnlyItem(item, sharedPictureUrlOf(bank.id, id), printed);
  return (
    <>
      <PageHeader
        title={title}
        description={fill(t('xr.g3.sharedBy'), { name: bank.ownerName })}
        actions={actions}
      />
      <Problem error={study.error} />
      <div className="x-split x-split--detail">
        <div className="x-screen-reading">
          <QuestionBody session={session} onOpenMedia={() => undefined} />
        </div>
        <aside className="x-side">
          <OwnMarks bankId={bank.id} item={item} />
          <Attempts id={id} />
        </aside>
      </div>
    </>
  );
}

function Loaded({ bank, questionId }: { bank: SharedBank; questionId: string }) {
  const { t } = useI18n();
  const load = useCallback(() => fetchSharedQuestion(bank.id, questionId), [bank.id, questionId]);
  const { state } = useQuery(load);
  if (state.status === 'error') return <Problem error={state.error} />;
  if (state.status === 'loading') return <p className="x-hint">{t('common.loading')}</p>;
  return <Detail key={questionId} bank={bank} item={state.data} />;
}

/**
 * One question of a bank shared with the learner (S-08 for an invitee, M43): the reading column
 * with the book's key and explanation as a study session reveals them, the learner's own marks,
 * notes and record. Read-only: no editing, source files, owner notes or AI note; the server
 * keeps it inside the invitation, and when the invitation ends, so does the page.
 */
export function SharedQuestion() {
  const params = useParams();
  const questionId = params['id'] ?? '';
  return (
    <SharedGate bankId={params['bankId'] ?? ''}>
      {(bank) => <Loaded bank={bank} questionId={questionId} />}
    </SharedGate>
  );
}
