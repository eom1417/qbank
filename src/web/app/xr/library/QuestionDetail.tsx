import { useCallback } from 'react';
import { useNavigate, useParams } from 'react-router';
import type { QuestionResponse } from '../../../../contracts/questions.js';
import { fetchBank } from '../../../capabilities/library/api.js';
import { fetchTags } from '../../../capabilities/library/taxonomy-api.js';
import { fetchQuestion } from '../../../capabilities/review/api.js';
import { fetchSources } from '../../../capabilities/sources/api.js';
import { startStudy } from '../../../capabilities/study/api.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Pencil, Play } from '../../../design-system/components/xr/core/icons.js';
import { bookTitle } from '../../../capabilities/sources/book-title.js';
import { PageHeader } from '../../../design-system/components/xr/shell/AppShell.js';
import { QuestionBody } from '../../../design-system/components/xr/study/QuestionBody.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { usePrintedNumber } from '../../../platform/i18n/printed-number.js';
import { Attempts, MyMarks } from './DetailSide.js';
import { readOnlySession } from './read-only-session.js';
import { Problem } from '../../../capabilities/library/xr/Problem.js';

const ready = <T,>(state: { status: string; data?: T }) =>
  state.status === 'ready' ? (state as { data: T }).data : null;

/** The question's bank name, its book's name and year, and its classifications. */
function usePlace(q: QuestionResponse) {
  const bank = ready(useQuery(useCallback(() => fetchBank(q.bankId), [q.bankId])).state);
  const sources = ready(useQuery(useCallback(() => fetchSources(q.bankId), [q.bankId])).state);
  const source = sources?.sources.find((s) => s.id === q.sourceId);
  const names = new Map(ready(useQuery(fetchTags).state)?.tags.map((tag) => [tag.id, tag.name]));
  const book = {
    topics: q.tags.flatMap((tag) => names.get(tag.id) ?? []),
    source: source ? bookTitle(source.fileName) : '',
    year: source?.editionYear ?? null,
  };
  return { bankName: bank?.name ?? '', book };
}

function Detail({ q }: { q: QuestionResponse }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { bankName, book } = usePlace(q);
  const printed = usePrintedNumber();
  const study = useAction(async () => {
    const session = await startStudy({ bankIds: [q.bankId], questionIds: [q.id] }, 'random', 1);
    void navigate(`/study/sessions/${session.id}`);
  });
  const actions = (
    <>
      <Button icon={Pencil} onClick={() => void navigate(`/questions/${q.id}/edit`)}>
        {t('xr.q.edit')}
      </Button>
      <Button
        variant="primary"
        icon={Play}
        disabled={q.status !== 'eligible' || study.busy}
        onClick={() => void study.run()}
      >
        {t('xr.q.study')}
      </Button>
    </>
  );
  const version = q.version <= 1 ? t('xr.q.version1') : fill(t('xr.q.versionN'), { v: q.version });
  return (
    <>
      <PageHeader
        title={`${bankName} · ${printed(q.number)}`}
        description={version}
        actions={actions}
      />
      <Problem error={study.error} />
      <div className="x-split x-split--detail">
        <div className="x-screen-reading">
          <QuestionBody session={readOnlySession(q, book, printed)} onOpenMedia={() => undefined} />
        </div>
        <aside className="x-side">
          <MyMarks id={q.id} />
          <Attempts id={q.id} />
        </aside>
      </div>
    </>
  );
}

/** Question detail (S-08): the reading column with the source explanation, marks and record. */
export function QuestionDetail() {
  const { t } = useI18n();
  const id = useParams()['id'] ?? '';
  const { state } = useQuery(useCallback(() => fetchQuestion(id), [id]));
  if (state.status === 'error') return <Problem error={state.error} />;
  if (state.status === 'loading') return <p className="x-hint">{t('common.loading')}</p>;
  return <Detail key={state.data.id} q={state.data} />;
}
