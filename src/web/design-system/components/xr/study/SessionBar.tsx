import { IconButton } from '../core/Button.js';
import { Badge } from '../core/Feedback.js';
import { Bookmark, Ellipsis, Flag, LayoutGrid, NotebookPen, Star, X } from '../core/icons.js';
import { Menu, type MenuItem } from '../core/Menu.js';
import type { Layout } from '../core/use-layout.js';
import { useXrText } from '../i18n/text.js';
import type { ItemState, MarkKind, Rules } from './model.js';
import { Timer } from './Timer.js';
import './bars.css';

export type PanelKind = 'navigator' | 'notes';

interface SessionBarProps {
  rules: Rules;
  layout: Layout;
  position: number;
  total: number;
  answered: number;
  state: ItemState;
  panel: PanelKind | null;
  saveLine?: string | undefined;
  menu: readonly MenuItem[];
  onToggle(kind: MarkKind): void;
  onPanel(kind: PanelKind): void;
  onExit(): void;
}

/** A share-link take keeps only the share's own mark (C-9): no account to keep the rest in. */
function shownMarks(rules: Rules, layout: Layout) {
  const tools = !rules.limited;
  return {
    showMark: rules.usesMark,
    showFlag: tools && (!rules.usesMark || layout !== 'phone'),
    showFav: tools && layout !== 'phone',
  };
}

function Marks({ rules, layout, state, onToggle }: SessionBarProps) {
  const t = useXrText();
  const wide = layout === 'wide';
  const { showMark, showFlag, showFav } = shownMarks(rules, layout);
  return (
    <div className="x-bar-group" role="group" aria-label={t('bar.marks')}>
      {showMark && (
        <IconButton
          icon={Bookmark}
          tone="mark"
          size="study"
          label={t(state.mark.on ? 'bar.marked' : 'bar.mark')}
          showLabel={wide}
          shortcut="M"
          pressed={state.mark.on}
          status={state.mark.status}
          onClick={() => onToggle('mark')}
        />
      )}
      {showFlag && (
        <IconButton
          icon={Flag}
          tone="flag"
          size="study"
          label={t(state.flag.on ? 'bar.flagged' : 'bar.flag')}
          showLabel={wide}
          shortcut="F"
          pressed={state.flag.on}
          status={state.flag.status}
          onClick={() => onToggle('flag')}
        />
      )}
      {showFav && (
        <IconButton
          icon={Star}
          tone="fav"
          size="study"
          label={t(state.fav.on ? 'bar.favorited' : 'bar.favorite')}
          showLabel={wide}
          shortcut="S"
          pressed={state.fav.on}
          status={state.fav.status}
          onClick={() => onToggle('fav')}
        />
      )}
    </div>
  );
}

function Where({ rules, position, total, layout }: SessionBarProps) {
  const t = useXrText();
  const mode = t(rules.review ? 'mode.review' : rules.mode === 'exam' ? 'mode.exam' : 'mode.tutor');
  return (
    <div className="x-bar-where">
      {layout !== 'phone' && (
        <Badge tone={rules.mode === 'exam' && !rules.review ? 'mark' : 'accent'}>{mode}</Badge>
      )}
      <span className="x-bar-pos x-tnum">
        <span className="x-bar-pos-long">{t('bar.position', { n: position + 1, total })}</span>
        <span className="x-bar-pos-short">
          {t('bar.positionShort', { n: position + 1, total })}
        </span>
      </span>
    </div>
  );
}

/** The thin session header: where you are, time, marks and the tools around the question. */
/** Notes (not on phone: it moves to the menu), the navigator and the overflow menu. */
function Tools(props: SessionBarProps) {
  const t = useXrText();
  const { layout, state, panel, onPanel } = props;
  const notes = layout !== 'phone' && !props.rules.limited;
  return (
    <>
      {notes && (
        <IconButton
          icon={NotebookPen}
          size="study"
          label={t(state.note ? 'bar.notesHas' : 'bar.notes')}
          shortcut="N"
          pressed={panel === 'notes'}
          status={undefined}
          className={state.note ? 'x-has-note' : undefined}
          onClick={() => onPanel('notes')}
        />
      )}
      <IconButton
        icon={LayoutGrid}
        size="study"
        label={t('bar.navigator')}
        shortcut="G"
        pressed={panel === 'navigator'}
        onClick={() => onPanel('navigator')}
      />
      <Menu
        icon={Ellipsis}
        label={t('bar.more')}
        closeLabel={t('common.close')}
        items={props.menu}
        size="study"
      />
    </>
  );
}

export function SessionBar(props: SessionBarProps) {
  const t = useXrText();
  const { rules, layout } = props;
  const progress = props.total > 0 ? props.answered / props.total : 0;
  const marks = !rules.limited || rules.usesMark;
  return (
    <header className="x-bar">
      <div className="x-bar-row">
        <div className="x-bar-start">
          <IconButton icon={X} size="study" label={t('bar.exit')} onClick={props.onExit} />
          <Where {...props} />
        </div>
        <div className="x-bar-end">
          {props.saveLine && layout !== 'phone' && (
            <span className="x-bar-save">{props.saveLine}</span>
          )}
          {!rules.review && <Timer deadline={rules.deadline} startedAt={rules.startedAt} />}
          {marks && <span className="x-bar-sep" aria-hidden="true" />}
          {marks && <Marks {...props} />}
          <span className="x-bar-sep" aria-hidden="true" />
          <Tools {...props} />
        </div>
      </div>
      <div className="x-bar-progress" aria-hidden="true">
        <span style={{ inlineSize: `${(progress * 100).toFixed(2)}%` }} />
      </div>
    </header>
  );
}
