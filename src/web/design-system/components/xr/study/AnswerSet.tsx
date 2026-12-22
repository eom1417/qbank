import { useId, type MouseEvent } from 'react';
import { cx } from '../core/cx.js';
import { Check, CircleSlash2, Undo2, X } from '../core/icons.js';
import { useXrText } from '../i18n/text.js';
import { Content } from './Content.js';
import type { Media, OptionView } from './model.js';
import './answers.css';

export interface AnswerSetProps {
  options: readonly OptionView[];
  lang: 'en' | 'ar';
  media: Record<string, Media>;
  figureLabel(mediaId: string): string;
  onOpenMedia(mediaId: string): void;
  choose: number;
  chosen: readonly string[];
  eliminated: readonly string[];
  /** No more changes: answered, submitted or locked. */
  locked: boolean;
  /** Correct letters, only when the rules allow showing them. */
  correct: readonly string[] | null;
  onChoose(letters: string[]): void;
  /** Absent when the rules allow no elimination (share-link takes). */
  onEliminate?: ((letters: string[]) => void) | undefined;
}

type Outcome = 'correct' | 'chosen-correct' | 'chosen-wrong' | undefined;

function outcomeOf(
  letter: string,
  chosen: readonly string[],
  correct: readonly string[] | null,
): Outcome {
  if (!correct) return undefined;
  const right = correct.includes(letter);
  if (chosen.includes(letter)) return right ? 'chosen-correct' : 'chosen-wrong';
  return right ? 'correct' : undefined;
}

/** A pointer action that ends a text selection inside the row is not an answer. */
function selectingText(event: MouseEvent<HTMLElement>) {
  const selection = window.getSelection();
  return (
    !!selection && !selection.isCollapsed && event.currentTarget.contains(selection.anchorNode)
  );
}

function Verdict({ outcome }: { outcome: Outcome }) {
  const t = useXrText();
  if (!outcome) return null;
  const right = outcome !== 'chosen-wrong';
  const words = {
    correct: t('answer.correct'),
    'chosen-correct': t('answer.yoursCorrect'),
    'chosen-wrong': t('answer.yours'),
  }[outcome];
  const Glyph = right ? Check : X;
  return (
    <span className={cx('x-opt-verdict', right ? 'x-opt-verdict--right' : 'x-opt-verdict--wrong')}>
      <Glyph className="x-icon x-icon--s" aria-hidden="true" />
      {words}
    </span>
  );
}

interface RowProps extends AnswerSetProps {
  option: OptionView;
  name: string;
}

function StrikeButton({
  letter,
  struck,
  onToggle,
}: {
  letter: string;
  struck: boolean;
  onToggle(): void;
}) {
  const t = useXrText();
  const label = t(struck ? 'answer.restore' : 'answer.eliminate', { letter });
  const Glyph = struck ? Undo2 : CircleSlash2;
  return (
    <button
      type="button"
      className="x-opt-strike"
      aria-pressed={struck}
      aria-label={label}
      title={label}
      onClick={onToggle}
    >
      <Glyph className="x-icon" aria-hidden="true" />
    </button>
  );
}

/** Right-click eliminates on mouse only; touch long-press keeps the native text menu. */
function onContext(locked: boolean, toggle: () => void) {
  return (event: MouseEvent<HTMLElement>) => {
    const native = event.nativeEvent;
    const mouse = !(native instanceof PointerEvent) || native.pointerType === 'mouse';
    if (locked || !mouse || !window.getSelection()?.isCollapsed) return;
    event.preventDefault();
    toggle();
  };
}

function OptionInput({ props, on, struck }: { props: RowProps; on: boolean; struck: boolean }) {
  const t = useXrText();
  const { option, chosen, choose } = props;
  const letter = option.letter;
  const pick = () =>
    props.onChoose(
      on ? chosen.filter((l) => l !== letter) : choose === 1 ? [letter] : [...chosen, letter],
    );
  const name = t('answer.option', { letter }) + (struck ? `, ${t('answer.eliminated')}` : '');
  return (
    <input
      className="x-sr"
      type={choose === 1 ? 'radio' : 'checkbox'}
      name={props.name}
      value={letter}
      checked={on}
      disabled={props.locked || struck}
      aria-label={name}
      onChange={pick}
      onClick={(event) => {
        if (choose === 1 && on && event.detail > 0) pick();
      }}
    />
  );
}

function Row(props: RowProps) {
  const { option, chosen, eliminated, locked } = props;
  const letter = option.letter;
  const struck = eliminated.includes(letter);
  const on = chosen.includes(letter);
  const outcome = outcomeOf(letter, chosen, props.correct);
  const toggleStrike = () =>
    props.onEliminate?.(struck ? eliminated.filter((l) => l !== letter) : [...eliminated, letter]);
  return (
    <div
      className="x-opt"
      data-on={on || undefined}
      data-struck={struck || undefined}
      data-outcome={outcome}
      data-locked={locked || undefined}
      onContextMenu={onContext(locked || !props.onEliminate, toggleStrike)}
    >
      <label
        className="x-opt-main"
        onClick={(event) => {
          if (selectingText(event)) event.preventDefault();
        }}
      >
        <OptionInput props={props} on={on} struck={struck} />
        <span
          className={cx('x-opt-letter', props.choose !== 1 && 'x-opt-letter--square')}
          aria-hidden="true"
        >
          {letter}
        </span>
        <Content
          blocks={option.blocks}
          field={`option:${letter}`}
          lang={props.lang}
          media={props.media}
          figureLabel={props.figureLabel}
          onOpenMedia={props.onOpenMedia}
          inline={true}
        />
      </label>
      {outcome && <Verdict outcome={outcome} />}
      {!outcome && !locked && props.onEliminate && (
        <StrikeButton letter={letter} struck={struck} onToggle={toggleStrike} />
      )}
    </div>
  );
}

/**
 * The answer options. Letter, content and the eliminate control keep fixed places in the
 * content's direction. Eliminated options cannot be chosen until restored; eliminating the
 * chosen option clears it (the session source enforces this; STU-05).
 */
export function AnswerSet(props: AnswerSetProps) {
  const t = useXrText();
  const name = useId();
  return (
    <fieldset className="x-answers" lang={props.lang} dir={props.lang === 'ar' ? 'rtl' : 'ltr'}>
      <legend className="x-sr">{t('answer.legend')}</legend>
      {props.choose > 1 && (
        <p className="x-answers-hint">{t('answer.chooseN', { n: props.choose })}</p>
      )}
      {props.options.map((option) => (
        <Row key={option.letter} {...props} option={option} name={name} />
      ))}
    </fieldset>
  );
}
