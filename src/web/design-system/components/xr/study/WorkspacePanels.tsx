import { IconButton } from '../core/Button.js';
import { Dialog } from '../core/Dialog.js';
import { X } from '../core/icons.js';
import type { Layout } from '../core/use-layout.js';
import { useXrText } from '../i18n/text.js';
import { FinishReview } from './FinishReview.js';
import type { MapFilter } from './map-model.js';
import { MediaViewer } from './MediaViewer.js';
import { Navigator } from './Navigator.js';
import { NotesPanel } from './NotesPanel.js';
import type { PanelKind } from './SessionBar.js';
import type { StudySession } from './session.js';
import { ReadingDialog, ReportDialog, ShortcutsDialog, type ReadingPrefs } from './StudyDialogs.js';

export type WorkspaceDialog = 'finish' | 'report' | 'reading' | 'keys';
/** The navigator's starting filter; `n` changes to reopen it with the same filter. */
export interface NavRequest {
  filter: MapFilter;
  n: number;
}

interface PanelProps {
  kind: PanelKind;
  docked: boolean;
  layout: Layout;
  session: StudySession;
  nav: NavRequest;
  onGo(position: number): void;
  onClose(): void;
}

function PanelBody({ kind, session, nav, onGo }: PanelProps) {
  const { rules } = session;
  if (kind === 'notes') {
    return (
      <NotesPanel key={session.question.id} note={session.state.note} onSave={session.saveNote} />
    );
  }
  return (
    <Navigator
      key={`${nav.filter}-${nav.n}`}
      cells={session.cells}
      current={session.position}
      usesMark={rules.usesMark}
      showResults={rules.review || rules.mode === 'tutor'}
      initialFilter={nav.filter}
      onGo={onGo}
    />
  );
}

/** Navigator or notes: docked beside the question on desktop, a drawer or sheet elsewhere. */
export function SidePanel(props: PanelProps) {
  const t = useXrText();
  const title = t(props.kind === 'navigator' ? 'bar.navigator' : 'bar.notes');
  if (!props.docked) {
    return (
      <Dialog
        open={true}
        onClose={props.onClose}
        title={title}
        closeLabel={t('common.close')}
        variant={props.layout === 'phone' ? 'sheet' : 'drawer'}
      >
        <PanelBody {...props} />
      </Dialog>
    );
  }
  return (
    <aside className="x-ws-panel" aria-label={title}>
      <header className="x-ws-panel-head">
        <h2 className="x-ws-panel-title">{title}</h2>
        <IconButton icon={X} size="compact" label={t('common.close')} onClick={props.onClose} />
      </header>
      <div className="x-ws-panel-body">
        <PanelBody {...props} />
      </div>
    </aside>
  );
}

interface DialogsProps {
  session: StudySession;
  open: WorkspaceDialog | null;
  media: number | null;
  prefs: ReadingPrefs;
  onPrefs(prefs: ReadingPrefs): void;
  onMedia(index: number | null): void;
  onClose(): void;
  onReview(filter: 'unanswered' | 'marked'): void;
  onReported(): void;
}

/** Every dialog the workspace can open; only one is open at a time. */
export function WorkspaceDialogs(props: DialogsProps) {
  const t = useXrText();
  const { session, open, onClose } = props;
  const items = Object.values(session.question.media);
  return (
    <>
      <FinishReview
        open={open === 'finish'}
        mode={session.rules.mode}
        usesMark={session.rules.usesMark}
        cells={session.cells}
        current={session.position}
        unsaved={session.unsaved}
        onClose={onClose}
        onReview={props.onReview}
        onGo={(position) => (onClose(), session.go(position))}
        onFinish={() => (onClose(), session.finish())}
      />
      <ReportDialog
        key={`${session.question.id}-${open === 'report'}`}
        open={open === 'report'}
        onClose={onClose}
        onSend={(kind, detail) => (session.report(kind, detail), props.onReported())}
      />
      <ReadingDialog
        open={open === 'reading'}
        onClose={onClose}
        prefs={props.prefs}
        onChange={props.onPrefs}
      />
      <ShortcutsDialog open={open === 'keys'} onClose={onClose} />
      <MediaViewer
        items={items}
        index={props.media}
        label={(index) => t('media.label', { n: index + 1 })}
        onIndex={props.onMedia}
      />
    </>
  );
}
