import { useId, type ReactNode } from 'react';
import { Button } from './Button.js';

export interface Choice {
  value: string;
  /** The option's own words, without its letter. */
  label: string;
  /** The words laid out (paragraphs, highlights); shown instead of `label` when given. */
  content?: ReactNode;
  /** The option's letter or label, shown bold apart from its words (DF-17). */
  letter?: string | undefined;
  /** Struck out by the learner: not choosable until restored (STU-05). */
  struck?: boolean | undefined;
  /** After the answer: right, the user's wrong pick, or nothing to say. */
  mark?: 'right' | 'wrong' | undefined;
  /** What the mark means, in words: never colour alone (UAT-083). */
  markLabel?: string | undefined;
}

const SYMBOL = { right: '✓', wrong: '✕' } as const;

/** A button beside each choice that strikes it out or restores it. */
interface StrikeControl {
  label(choice: Choice): string;
  onToggle(value: string): void;
}

interface ChoiceListProps {
  legend: string;
  choices: readonly Choice[];
  selected: readonly string[];
  /** Several right answers allowed (checkboxes) or one (radio buttons). */
  multiple: boolean;
  /** Locked once the answer is sent. */
  disabled?: boolean;
  onChange(selected: string[]): void;
  /** Striking out choices (STU-05); absent where it does not apply. */
  strike?: StrikeControl | undefined;
}

function ChoiceLabel(props: {
  choice: Choice;
  name: string;
  type: 'checkbox' | 'radio';
  checked: boolean;
  disabled: boolean;
  onToggle(): void;
}) {
  const { choice } = props;
  const look = `${choice.mark ? ` qb-choice--${choice.mark}` : ''}${choice.struck ? ' qb-choice--struck' : ''}`;
  return (
    <label className={`qb-choice${look}`}>
      <input
        type={props.type}
        name={props.name}
        value={choice.value}
        checked={props.checked}
        disabled={props.disabled || choice.struck === true}
        onChange={props.onToggle}
      />
      {choice.letter && <strong className="qb-choice__letter">{choice.letter}</strong>}
      <span className="qb-choice__text" dir="auto">
        {choice.content ?? choice.label}
      </span>
      {choice.mark && (
        <span className="qb-choice__mark">
          <span aria-hidden="true">{SYMBOL[choice.mark]}</span> {choice.markLabel}
        </span>
      )}
    </label>
  );
}

/** The options of a question as native radio buttons or checkboxes, marked after the answer. */
export function ChoiceList({
  legend,
  choices,
  selected,
  multiple,
  disabled = false,
  onChange,
  strike,
}: ChoiceListProps) {
  const name = useId();
  const toggle = (value: string) => {
    if (!multiple) return onChange([value]);
    onChange(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value]);
  };
  return (
    <fieldset className="qb-choices">
      <legend className="qb-field__label">{legend}</legend>
      {choices.map((choice) => {
        const label = (
          <ChoiceLabel
            key={choice.value}
            choice={choice}
            name={name}
            type={multiple ? 'checkbox' : 'radio'}
            checked={selected.includes(choice.value)}
            disabled={disabled}
            onToggle={() => toggle(choice.value)}
          />
        );
        if (!strike) return label;
        return (
          <div key={choice.value} className="qb-choice-row">
            {label}
            <Button
              variant="ghost"
              aria-pressed={choice.struck === true}
              onClick={() => strike.onToggle(choice.value)}
            >
              {strike.label(choice)}
            </Button>
          </div>
        );
      })}
    </fieldset>
  );
}
