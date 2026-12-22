import { useCallback, useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { ClipboardCheck, Info, Play } from '../../../design-system/components/xr/core/icons.js';
import { PageHeader, PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useL } from '../../l10n.js';
import { go } from '../../router.js';
import { useSettings } from '../../settings.js';
import { useDb } from '../../sim/db.js';
import { startImport } from '../../sim/import-actions.js';
import { ConfigureStep, type ImportConfig } from './ConfigureStep.js';
import { FilesStep, pickFiles, useUploads, type Picked } from './ImportFiles.js';
import { ImportQueue } from './ImportQueue.js';

const START: ImportConfig = {
  bankId: 'cardio',
  kind: 'book',
  pages: '',
  rights: false,
  capabilities: [],
};

function useImportDraft() {
  const l = useL();
  const { settings } = useSettings();
  const [files, setFiles] = useState<Picked[]>([]);
  const [config, setConfig] = useState<ImportConfig>(START);
  const [started, setStarted] = useState(0);
  const update = useCallback((fn: (p: Picked[]) => Picked[]) => setFiles(fn), []);
  useUploads(
    settings.latency,
    update,
    files.some((f) => !f.problem && f.sent < 1),
  );
  const ready = files.filter((f) => !f.problem && f.sent >= 1);
  const start = () => {
    ready.forEach((f) =>
      startImport({
        file: f.name,
        bankId: config.bankId,
        bookTitle: f.name.replace(/\.[^.]+$/, ''),
        editionYear: f.year,
        pages: 60,
        capabilities: config.capabilities,
      }),
    );
    setStarted(ready.length);
    setFiles([]);
    setConfig(START);
  };
  const add = (list: File[]) => setFiles((x) => [...x, ...pickFiles(list, l)]);
  const remove = (key: string) => setFiles((x) => x.filter((f) => f.key !== key));
  return {
    files,
    add,
    remove,
    config,
    setConfig,
    ready,
    start,
    started,
    canStart: ready.length > 0 && config.rights,
  };
}

function StartBar({ draft }: { draft: ReturnType<typeof useImportDraft> }) {
  const l = useL();
  return (
    <div className="proto-actions">
      <Button variant="primary" icon={Play} disabled={!draft.canStart} onClick={draft.start}>
        {l(`Start import (${draft.ready.length})`, `ابدأ الاستيراد (${draft.ready.length})`)}
      </Button>
      {!draft.config.rights && (
        <span className="proto-hint">
          {l('Confirm your right to use the material first.', 'أكّد حقك في استخدام المادة أولًا.')}
        </span>
      )}
    </div>
  );
}

/** Import center (S-15): files → configure → start, on one page; the queue below. */
export function ImportCenter() {
  const l = useL();
  const held = useDb().held.filter((h) => h.status === 'held').length;
  const draft = useImportDraft();
  const chosen = draft.files.length > 0;
  const quality = (
    <Button icon={ClipboardCheck} onClick={() => go('#/imports/quality')}>
      {l(`Quality center (${held} held)`, `مركز الجودة (${held} معلق)`)}
    </Button>
  );
  const started = l(
    `${draft.started} import(s) started. You can leave this page; they keep running.`,
    `بدأ ${draft.started} استيراد. يمكنك مغادرة الصفحة؛ يستمر العمل.`,
  );
  const description = l(
    'Bring books in. Questions that need a look are held for review, never guessed.',
    'أدخل الكتب. الأسئلة التي تحتاج مراجعة تُعلَّق، ولا تُخمَّن.',
  );
  return (
    <>
      <PageHeader title={l('Imports', 'الاستيراد')} description={description} actions={quality} />
      <PageSection title={l('1 · Files', '1 · الملفات')}>
        <FilesStep files={draft.files} onAdd={draft.add} onRemove={draft.remove} />
      </PageSection>
      {chosen && <ConfigureStep config={draft.config} onConfig={draft.setConfig} />}
      {chosen && <StartBar draft={draft} />}
      {draft.started > 0 && <Callout icon={Info}>{started}</Callout>}
      <PageSection title={l('Queue', 'قائمة الانتظار')}>
        <ImportQueue />
      </PageSection>
    </>
  );
}
