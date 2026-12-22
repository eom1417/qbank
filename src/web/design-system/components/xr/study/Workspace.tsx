import { useRef, useState } from 'react';
import {
  ALargeSmall,
  Flag,
  Keyboard,
  ListChecks,
  MessageSquareExclamationPoint,
  NotebookPen,
  Star,
  type LucideIcon,
} from '../core/icons.js';
import type { MenuItem } from '../core/Menu.js';
import { docks, useLayout, type Layout } from '../core/use-layout.js';
import { useXrText, type XrKey } from '../i18n/text.js';
import { ActionBar, type Primary } from './ActionBar.js';
import {
  addHighlight,
  recolorHighlight,
  removeHighlight,
  removeTouching,
} from './highlight-ranges.js';
import { HighlightPopover } from './HighlightPopover.js';
import { nextMarked, type MapFilter } from './map-model.js';
import type { HighlightColor } from './model.js';
import { QuestionBody } from './QuestionBody.js';
import { SessionBar, type PanelKind } from './SessionBar.js';
import type { StudySession } from './session.js';
import type { ReadingPrefs } from './StudyDialogs.js';
import { useHighlighter } from './use-highlighter.js';
import { useStudyKeys } from './use-study-keys.js';
import {
  SidePanel,
  WorkspaceDialogs,
  type NavRequest,
  type WorkspaceDialog,
} from './WorkspacePanels.js';
import './workspace.css';

export interface WorkspaceProps {
  session: StudySession;
  prefs: ReadingPrefs;
  onPrefs(prefs: ReadingPrefs): void;
  onExit(): void;
  /** Open with the navigator showing this filter (e.g. reviewing only incorrect answers). */
  startFilter?: MapFilter | undefined;
}

function primaryOf(s: StudySession): Primary {
  const answering =
    s.rules.mode === 'tutor' && !s.rules.review && !s.state.submitted && !s.state.locked;
  if (answering)
    return {
      kind: 'submit',
      ready:
        s.question.choose === 0
          ? s.state.chosen.length > 0
          : s.state.chosen.length === s.question.choose,
    };
  return s.position === s.total - 1 ? { kind: 'finish' } : { kind: 'next' };
}

const toggled = (list: readonly string[], letter: string) =>
  list.includes(letter) ? list.filter((l) => l !== letter) : [...list, letter];

const NOTICE_MS = 4000;

function useUi(layout: Layout, startFilter: MapFilter | undefined) {
  const [panel, setPanel] = useState<PanelKind | null>(() =>
    docks(layout) || startFilter ? 'navigator' : null,
  );
  const [nav, setNav] = useState<NavRequest>({ filter: startFilter ?? 'all', n: 0 });
  const [dialog, setDialog] = useState<WorkspaceDialog | null>(null);
  const [media, setMedia] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const togglePanel = (kind: PanelKind) => setPanel((open) => (open === kind ? null : kind));
  const review = (filter: 'unanswered' | 'marked') => {
    setDialog(null);
    setNav((n) => ({ filter, n: n.n + 1 }));
    setPanel('navigator');
  };
  const announce = (text: string) => {
    setDialog(null);
    setNotice(text);
    window.setTimeout(() => setNotice(null), NOTICE_MS);
  };
  return {
    panel,
    setPanel,
    togglePanel,
    nav,
    review,
    dialog,
    setDialog,
    media,
    setMedia,
    notice,
    announce,
  };
}
type Ui = ReturnType<typeof useUi>;

type Text = ReturnType<typeof useXrText>;

/** On a phone the bar keeps only the essentials; the rest moves into the menu. */
function phoneItems(session: StudySession, ui: Ui, t: Text): MenuItem[] {
  const { rules, state } = session;
  const notes = () => ui.togglePanel('notes');
  const items: MenuItem[] = [
    { id: 'notes', label: t('bar.notes'), icon: NotebookPen, onSelect: notes },
  ];
  if (rules.usesMark) {
    const label = t(state.flag.on ? 'bar.flagged' : 'bar.flag');
    items.push({ id: 'flag', label, icon: Flag, onSelect: () => session.toggle('flag') });
  }
  const fav = t(state.fav.on ? 'bar.favorited' : 'bar.favorite');
  items.push({ id: 'fav', label: fav, icon: Star, onSelect: () => session.toggle('fav') });
  return items;
}

function useMenu(session: StudySession, ui: Ui, layout: Layout): MenuItem[] {
  const t = useXrText();
  const open = (id: WorkspaceDialog, label: XrKey, icon: LucideIcon, shortcut?: string) => ({
    id,
    label: t(label),
    icon,
    shortcut,
    onSelect: () => ui.setDialog(id),
  });
  const items = [
    ...(layout === 'phone' && !session.rules.limited ? phoneItems(session, ui, t) : []),
    open('reading', 'menu.reading', ALargeSmall),
    // A share-link take has no account to send a report from (C-9).
    ...(session.rules.limited
      ? []
      : [open('report', 'menu.report', MessageSquareExclamationPoint)]),
    open('keys', 'menu.keys', Keyboard, '?'),
  ];
  if (!session.rules.review) items.push(open('finish', 'menu.finish', ListChecks, 'E'));
  return items;
}

function useHighlighting(
  session: StudySession,
  root: React.RefObject<HTMLDivElement | null>,
  ui: Ui,
) {
  const t = useXrText();
  const hl = useHighlighter(root, session.state.highlights);
  const [lastColor, setLastColor] = useState<HighlightColor>('yellow');
  const list = session.state.highlights;
  const color = (value: HighlightColor) => {
    const p = hl.prompt;
    if (!p) return;
    setLastColor(value);
    session.setHighlights(
      p.target
        ? recolorHighlight(list, p.target.id, value)
        : addHighlight(list, p.span, value, crypto.randomUUID()),
    );
    hl.dismiss();
  };
  // A tapped highlight goes by itself; a selection removes every highlight it touches, whole.
  const remove = () => {
    const p = hl.prompt;
    if (!p) return;
    session.setHighlights(
      p.target ? removeHighlight(list, p.target.id) : removeTouching(list, p.span),
    );
    hl.dismiss();
    ui.announce(t('hl.removed'));
  };
  return { ...hl, lastColor, color, remove };
}
type Highlighting = ReturnType<typeof useHighlighting>;

function useKeys(session: StudySession, ui: Ui, hl: Highlighting, act: Actions) {
  const { question: q, state } = session;
  const letter = (index: number) => q.options[index]?.letter;
  const tools = !session.rules.limited;
  useStudyKeys({
    choose: (i) => {
      const l = letter(i);
      if (l) session.choose(q.choose === 1 ? [l] : toggled(state.chosen, l));
    },
    eliminate: (i) => {
      const l = letter(i);
      if (l && tools) session.eliminate(toggled(state.eliminated, l));
    },
    primary: act.primary,
    move: act.move,
    toggle: (kind) => (kind === 'mark' ? session.rules.usesMark : tools) && session.toggle(kind),
    highlight: () => tools && hl.prompt && !hl.prompt.target && hl.color(hl.lastColor),
    notes: () => tools && ui.togglePanel('notes'),
    navigator: () => ui.togglePanel('navigator'),
    nextMarked: () => {
      const next = nextMarked(session.cells, session.position);
      if (next !== null) session.go(next);
    },
    finish: act.finish,
    help: () => ui.setDialog('keys'),
    close: () => ui.setPanel(null),
  });
}

function useActions(session: StudySession, ui: Ui, onExit: () => void) {
  const finish = () => (session.rules.review ? onExit() : ui.setDialog('finish'));
  const move = (step: 1 | -1) => {
    const to = session.position + step;
    if (to < 0 || to >= session.total || (step < 0 && session.rules.forwardOnly)) return;
    session.go(to);
  };
  const primary = () => {
    const p = primaryOf(session);
    if (p.kind === 'submit') return p.ready && session.submit();
    return p.kind === 'next' ? move(1) : finish();
  };
  return { finish, move, primary };
}
type Actions = ReturnType<typeof useActions>;

function Bar(props: {
  session: StudySession;
  ui: Ui;
  layout: Layout;
  menu: MenuItem[];
  onExit(): void;
}) {
  const { session, ui } = props;
  return (
    <SessionBar
      rules={session.rules}
      layout={props.layout}
      position={session.position}
      total={session.total}
      answered={session.cells.filter((c) => c.answered).length}
      state={session.state}
      panel={ui.panel}
      saveLine={session.saveProblem ?? undefined}
      menu={props.menu}
      onToggle={session.toggle}
      onPanel={ui.togglePanel}
      onExit={props.onExit}
    />
  );
}

function Actions({
  session,
  layout,
  act,
}: {
  session: StudySession;
  layout: Layout;
  act: Actions;
}) {
  return (
    <ActionBar
      layout={layout}
      canBack={session.position > 0 && !session.rules.forwardOnly}
      canForward={session.position < session.total - 1}
      primary={primaryOf(session)}
      onBack={() => act.move(-1)}
      onForward={() => act.move(1)}
      onPrimary={act.primary}
    />
  );
}

interface BodyProps {
  session: StudySession;
  ui: Ui;
  layout: Layout;
  root: React.RefObject<HTMLDivElement | null>;
  hl: Pick<Highlighting, 'onPointerDown' | 'onTap' | 'onClickCapture'>;
}

/** The reading column and, when open, the navigator or notes beside it. */
function Body({ session, ui, layout, root, hl }: BodyProps) {
  const docked = docks(layout);
  const goFromPanel = (position: number) => {
    session.go(position);
    if (!docked) ui.setPanel(null);
  };
  const openMedia = (id: string) => ui.setMedia(Object.keys(session.question.media).indexOf(id));
  return (
    <div className="x-ws-body">
      <main
        className="x-ws-read"
        ref={root}
        // It scrolls: a keyboard must reach it even once nothing in the question can be focused.
        tabIndex={0}
        onPointerDown={hl.onPointerDown}
        onPointerUp={hl.onTap}
        onClickCapture={hl.onClickCapture}
      >
        <QuestionBody key={session.question.id} session={session} onOpenMedia={openMedia} />
      </main>
      {ui.panel && (
        <SidePanel
          kind={ui.panel}
          docked={docked}
          layout={layout}
          session={session}
          nav={ui.nav}
          onGo={goFromPanel}
          onClose={() => ui.setPanel(null)}
        />
      )}
    </div>
  );
}

/** One workspace for Tutor, Exam and review; the session's rules decide what is shown. */
export function Workspace({ session, prefs, onPrefs, onExit, startFilter }: WorkspaceProps) {
  const t = useXrText();
  const layout = useLayout();
  const ui = useUi(layout, startFilter);
  const root = useRef<HTMLDivElement>(null);
  const hl = useHighlighting(session, root, ui);
  const act = useActions(session, ui, onExit);
  useKeys(session, ui, hl, act);
  const menu = useMenu(session, ui, layout);
  const docked = docks(layout);
  return (
    <div className="x-ws" data-panel={docked && ui.panel ? true : undefined}>
      <Bar session={session} ui={ui} layout={layout} menu={menu} onExit={onExit} />
      <Body session={session} ui={ui} layout={layout} root={root} hl={hl} />
      <Actions session={session} layout={layout} act={act} />
      {hl.prompt && !session.rules.limited && (
        <HighlightPopover
          prompt={hl.prompt}
          lastColor={hl.lastColor}
          onColor={hl.color}
          onRemove={hl.remove}
          onCancel={hl.dismiss}
          scroller={root}
        />
      )}
      <p className="x-ws-notice" role="status">
        {ui.notice ?? session.saveProblem ?? ''}
      </p>
      <WorkspaceDialogs
        session={session}
        open={ui.dialog}
        media={ui.media}
        prefs={prefs}
        onPrefs={onPrefs}
        onMedia={ui.setMedia}
        onClose={() => ui.setDialog(null)}
        onReview={ui.review}
        onReported={() => ui.announce(t('report.sent'))}
      />
    </div>
  );
}
