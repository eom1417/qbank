import { useCallback, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import type { QuestionResponse } from '../../../../contracts/questions.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import {
  Callout,
  InlineStatus,
  ProgressUnknown,
} from '../../../design-system/components/xr/core/Feedback.js';
import {
  ArrowLeft,
  Check,
  FileText,
  TriangleExclamationPoint,
} from '../../../design-system/components/xr/core/icons.js';
import { Tabs } from '../../../design-system/components/xr/core/Tabs.js';
import { docks, useLayout } from '../../../design-system/components/xr/core/use-layout.js';
import { PageHeader } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { fetchQuestion } from '../../review/api.js';
import { fetchSources } from '../api.js';
import { bookTitle } from '../book-title.js';
import { EditorFields } from './EditorFields.js';
import { EditorHistory } from './EditorHistory.js';
import { EditorIssues } from './EditorIssues.js';
import { EditorOperations } from './EditorOperations.js';
import { EditorPageReading } from './EditorPageReading.js';
import { AnswerImpactNote, EditorPlace } from './EditorPlace.js';
import { EditorPictures, EditorReports } from './EditorRecord.js';
import { EditorStatus } from './EditorStatus.js';
import { EditorTransfer } from './EditorTransfer.js';
import { OriginalPage, type EditorSource } from './OriginalPage.js';
import { useEditor, type Editor } from './use-editor.js';
import { useSourceJob } from './use-source-job.js';

type Pane = 'original' | 'extracted';

function Panes({
  q,
  source,
  extracted,
}: {
  q: QuestionResponse;
  source: EditorSource;
  extracted: ReactNode;
}) {
  const { t } = useI18n();
  const wide = docks(useLayout());
  const [pane, setPane] = useState<Pane>('extracted');
  const original = <OriginalPage q={q} source={source} />;
  if (wide)
    return (
      <div className="x-split x-split--edit">
        {original}
        <div>{extracted}</div>
      </div>
    );
  const tabs = [
    { id: 'original' as const, label: t('xr.imp.ed.original') },
    { id: 'extracted' as const, label: t('xr.imp.ed.extracted') },
  ];
  return (
    <Tabs label={t('xr.imp.ed.compare')} tabs={tabs} current={pane} onChange={(v) => setPane(v)}>
      {pane === 'original' ? original : extracted}
    </Tabs>
  );
}

function Header({ ed, source }: { ed: Editor; source: EditorSource }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const held = ed.q.status === 'needs_review';
  const back = held ? '/imports/quality' : `/questions/${ed.q.id}`;
  const actions = (
    <>
      <Button icon={ArrowLeft} onClick={() => void navigate(back)}>
        {held ? t('xr.imp.ed.back.quality') : t('xr.imp.ed.back.question')}
      </Button>
      <Button
        variant="primary"
        icon={Check}
        disabled={!ed.canSave}
        onClick={() => void ed.save.run()}
      >
        {t('xr.imp.ed.save')}
      </Button>
    </>
  );
  const version = fill(t('xr.imp.ed.version'), { v: ed.q.version });
  return (
    <PageHeader
      title={fill(t('xr.imp.ed.title'), { n: ed.q.number })}
      description={source ? `${bookTitle(source.fileName)} · ${version}` : version}
      actions={actions}
    />
  );
}

/** Below the pages: the page as read, reports, versions, another bank, hiding and deleting. */
function EditorRecords({ ed }: { ed: Editor }) {
  return (
    <>
      <EditorPageReading ed={ed} />
      <EditorReports ed={ed} />
      <EditorHistory key={ed.q.version} ed={ed} />
      <EditorTransfer ed={ed} />
      <EditorStatus ed={ed} />
    </>
  );
}

function Editing({ initial, source }: { initial: QuestionResponse; source: EditorSource }) {
  const { t } = useI18n();
  const ed = useEditor(initial);
  const jobs = useSourceJob(source);
  const extracted = (
    <div className="x-form">
      {ed.q.status === 'needs_review' && <EditorIssues ed={ed} jobs={jobs} />}
      <EditorFields draft={ed.draft} onChange={ed.onDraft} />
      <AnswerImpactNote ed={ed} />
      <EditorOperations ed={ed} jobs={jobs} source={source} />
      <EditorPlace ed={ed} />
      <EditorPictures ed={ed} />
    </div>
  );
  return (
    <>
      <Header ed={ed} source={source} />
      {ed.save.error && (
        <Callout icon={TriangleExclamationPoint} tone="warning">
          {t(ed.save.error)}
        </Callout>
      )}
      {ed.notice && (
        <p className="x-callout-line">
          <InlineStatus tone="quiet" icon={Check}>
            {ed.notice}
          </InlineStatus>
        </p>
      )}
      <Panes q={ed.q} source={source} extracted={extracted} />
      <EditorRecords ed={ed} />
    </>
  );
}

async function loadEditable(id: string) {
  const question = await fetchQuestion(id);
  const { sources } = await fetchSources(question.bankId);
  return { question, source: sources.find((s) => s.id === question.sourceId) ?? null };
}

/** Question editor (S-18): the page beside the extraction, what holds it and the repairs. */
export function EditorScreen() {
  const { t } = useI18n();
  const id = useParams().id ?? '';
  const { state } = useQuery(useCallback(() => loadEditable(id), [id]));
  if (state.status === 'loading') return <ProgressUnknown label={t('xr.imp.loading')} />;
  if (state.status === 'error') return <EmptyState icon={FileText} title={t(state.error)} />;
  const { question, source } = state.data;
  return <Editing key={question.id} initial={question} source={source} />;
}
