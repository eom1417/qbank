import { useCallback, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import type { BrowseRow } from '../../../../contracts/browse.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { NO_FILTER } from '../../../capabilities/library/xr/browse-model.js';
import { Problem } from '../../../capabilities/library/xr/Problem.js';
import { useSharedBanks, type SharedBank } from '../../../capabilities/library/xr/SharedBanks.js';
import { fetchFacets, startStudy } from '../../../capabilities/study/api.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { DataTable, EmptyState } from '../../../design-system/components/xr/core/Data.js';
import { Lock, Play } from '../../../design-system/components/xr/core/icons.js';
import { Tabs } from '../../../design-system/components/xr/core/Tabs.js';
import { PageHeader } from '../../../design-system/components/xr/shell/AppShell.js';
import { QuestionTable } from './QuestionTable.js';

type Tab = 'books' | 'questions';

/** Most questions one session asks. */
const SESSION_MAX = 200;

/** The books the invitation opens, with their years and ready questions: the server's. */
function SharedBooks({
  books,
}: {
  books: { id: string; fileName: string; editionYear: number | null; questions: number }[];
}) {
  const { t } = useI18n();
  return (
    <DataTable
      caption={t('xr.lib.books')}
      columns={[
        { key: 'name', label: t('xr.books.book'), render: (b) => <bdi>{b.fileName}</bdi> },
        {
          key: 'year',
          label: t('xr.build.edition'),
          render: (b) => (b.editionYear === null ? t('xr.build.noYear') : String(b.editionYear)),
        },
        { key: 'q', label: t('xr.lib.questions'), numeric: true, render: (b) => b.questions },
      ]}
      rows={books}
      rowKey={(b) => b.id}
    />
  );
}

/** Starts a session on the shared bank, or on one of its questions; the server keeps the scope. */
function useStudy(bankId: string) {
  const navigate = useNavigate();
  return useAction(async (questionIds: string[] | null, size: number) => {
    const scope = { bankIds: [bankId], ...(questionIds ? { questionIds } : {}) };
    const session = await startStudy(scope, 'random', Math.min(size, SESSION_MAX));
    void navigate(`/study/sessions/${session.id}`);
  });
}

function SharedPage({ bank }: { bank: SharedBank }) {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>('books');
  const load = useCallback(() => fetchFacets({ bankIds: [bank.id] }), [bank.id]);
  const facets = useQuery(load).state;
  const books = facets.status === 'ready' ? facets.data.books : [];
  const ready = books.reduce((n, b) => n + b.questions, 0);
  const study = useStudy(bank.id);
  const studyRow = (r: BrowseRow) => void study.run([r.id], 1);
  const actions = (
    <Button
      variant="primary"
      icon={Play}
      disabled={ready === 0 || study.busy}
      onClick={() => void study.run(null, ready)}
    >
      {t('xr.g3.studyBank')}
    </Button>
  );
  const tabs = [
    { id: 'books' as const, label: t('xr.lib.books'), count: books.length },
    { id: 'questions' as const, label: t('xr.lib.questions'), count: ready },
  ];
  return (
    <>
      <PageHeader
        title={bank.name}
        description={fill(t('xr.g3.sharedBy'), { name: bank.ownerName })}
        actions={actions}
      />
      <Problem error={study.error ?? (facets.status === 'error' ? facets.error : null)} />
      <Tabs<Tab> label={bank.name} tabs={tabs} current={tab} onChange={setTab}>
        {tab === 'books' ? (
          <SharedBooks books={books} />
        ) : (
          <QuestionTable initial={NO_FILTER} bankId={bank.id} onStudy={studyRow} />
        )}
      </Tabs>
    </>
  );
}

/**
 * A bank shared with the learner (S-06 for an invitee, M43): its books and its ready questions,
 * read-only within the invitation, studied as a whole or one question at a time. No editing,
 * source files, export or resharing; when the invitation ends, so does the page.
 */
export function SharedBank() {
  const { t } = useI18n();
  const bankId = useParams()['bankId'] ?? '';
  const { banks, loading } = useSharedBanks();
  const bank = banks.find((b) => b.id === bankId);
  if (loading) return <p className="x-hint">{t('common.loading')}</p>;
  if (!bank)
    return <EmptyState icon={Lock} title={t('xr.g3.accessEnded')} body={t('xr.g3.noShared')} />;
  return <SharedPage key={bank.id} bank={bank} />;
}
