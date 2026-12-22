import { useState, type ReactNode } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { ArrowLeft, Check } from '../../../design-system/components/xr/core/icons.js';
import { Tabs } from '../../../design-system/components/xr/core/Tabs.js';
import { docks, useLayout } from '../../../design-system/components/xr/core/use-layout.js';
import { PageHeader } from '../../../design-system/components/xr/shell/AppShell.js';
import { useL, type L } from '../../l10n.js';
import { go } from '../../router.js';
import type { Draft } from '../../sim/content.js';
import { useDb } from '../../sim/db.js';
import type { HeldReason } from '../../sim/data-imports.js';
import { editableOf, openBlockers, saveDraft, type Editable } from '../../sim/editing.js';
import { StateScreen } from '../StateScreen.js';
import { EditorFields } from './EditorFields.js';
import { EditorIssues } from './EditorIssues.js';
import { EditorOperations } from './EditorOperations.js';
import { opDone, settles, type OperationId } from './operations.js';
import { OriginalPage } from './OriginalPage.js';
import { reasonName } from './reasons.js';

const backOf = (e: Editable) =>
  e.kind === 'held' ? '#/imports/quality' : `#/library/question?id=${e.id}`;

function savedLine(version: number, open: readonly HeldReason[], e: Editable, l: L) {
  const saved = l(`Saved as version ${version}.`, `حُفظ كالإصدار ${version}.`);
  if (e.kind === 'catalogue') return saved;
  if (open.length === 0) return `${saved} ${l('It is ready for study.', 'أصبح جاهزًا للدراسة.')}`;
  const still = open.map((r) => reasonName(r, l)).join(', ');
  return `${saved} ${l(`Still held: ${still}.`, `ما زال معلقًا: ${still}.`)}`;
}

function useEditor(e: Editable, l: L) {
  const [draft, setDraft] = useState<Draft>(e.draft);
  const [resolved, setResolved] = useState<HeldReason[]>([]);
  const [extra, setExtra] = useState<HeldReason[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const withExtra = { ...e, reasons: [...new Set([...e.reasons, ...extra])] };
  const open = openBlockers(withExtra, draft, resolved);
  const resolve = (r: HeldReason) => setResolved((x) => [...x, r]);
  const operate = (id: OperationId) => {
    if (id === 'reread') setDraft(e.draft);
    if (id === 'enhance') {
      setExtra(['fidelity']);
      setResolved((x) => x.filter((r) => r !== 'fidelity'));
    }
    setResolved((x) => [...x, ...settles(id)]);
    setNotice(opDone(id, l));
  };
  const save = () => {
    const still = saveDraft(withExtra, draft, resolved);
    setNotice(savedLine(e.version + 1, still, e, l));
  };
  const onDraft = (patch: Partial<Draft>) => {
    setDraft((x) => ({ ...x, ...patch }));
    setNotice(null);
  };
  const dirty = JSON.stringify(draft) !== JSON.stringify(e.draft);
  return {
    draft,
    open,
    notice,
    dirty,
    resolve,
    operate,
    save,
    onDraft,
    changed: resolved.length > 0,
  };
}

type Pane = 'original' | 'extracted';

function Panes({ e, extracted }: { e: Editable; extracted: ReactNode }) {
  const l = useL();
  const wide = docks(useLayout());
  const [pane, setPane] = useState<Pane>('extracted');
  if (wide)
    return (
      <div className="proto-split proto-split--edit">
        <OriginalPage e={e} />
        <div>{extracted}</div>
      </div>
    );
  const tabs = [
    { id: 'original' as const, label: l('Original', 'الأصل') },
    { id: 'extracted' as const, label: l('Extracted', 'المستخرج') },
  ];
  return (
    <Tabs label={l('Compare', 'قارن')} tabs={tabs} current={pane} onChange={(v) => setPane(v)}>
      {pane === 'original' ? <OriginalPage e={e} /> : extracted}
    </Tabs>
  );
}

function Editor({ e }: { e: Editable }) {
  const l = useL();
  const ed = useEditor(e, l);
  const actions = (
    <>
      <Button icon={ArrowLeft} onClick={() => go(backOf(e))}>
        {e.kind === 'held' ? l('Quality', 'الجودة') : l('Question', 'السؤال')}
      </Button>
      <Button variant="primary" icon={Check} disabled={!ed.dirty && !ed.changed} onClick={ed.save}>
        {l('Save new version', 'احفظ إصدارًا جديدًا')}
      </Button>
    </>
  );
  const extracted = (
    <div className="proto-form">
      {e.kind === 'held' && (
        <EditorIssues draft={ed.draft} open={ed.open} onDraft={ed.onDraft} onResolve={ed.resolve} />
      )}
      <EditorFields draft={ed.draft} onChange={ed.onDraft} />
      <EditorOperations e={e} onDone={ed.operate} />
    </div>
  );
  return (
    <>
      <PageHeader
        title={`${e.printed} · ${l('Edit', 'تحرير')}`}
        description={`${e.book} · ${l(`Version ${e.version}`, `الإصدار ${e.version}`)}`}
        actions={actions}
      />
      {ed.notice && (
        <p className="proto-callout-line">
          <InlineStatus tone="quiet" icon={Check}>
            {ed.notice}
          </InlineStatus>
        </p>
      )}
      <Panes e={e} extracted={extracted} />
    </>
  );
}

/** Question editor (S-18): the page beside the extraction, what blocks it and the repair operations. */
export function EditorScreen({ params }: { params: URLSearchParams }) {
  const d = useDb();
  const id = params.get('id') ?? '';
  const e = editableOf(d, id);
  if (!e) return <StateScreen kind="not-found" />;
  if (d.role !== 'owner') return <StateScreen kind="access-ended" />;
  return <Editor key={id} e={e} />;
}
