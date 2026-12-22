import { useId, type ReactNode } from 'react';
import { Check } from './icons.js';
import './choice.css';

interface ChoiceProps {
  label: ReactNode;
  /** One line under the label: what turning it on does. */
  hint?: ReactNode;
  checked: boolean;
  disabled?: boolean | undefined;
  onChange(next: boolean): void;
}

function ChoiceRow(props: ChoiceProps & { kind: 'switch' | 'checkbox' }) {
  const hintId = useId();
  const described = props.hint ? hintId : undefined;
  const role = props.kind === 'switch' ? 'switch' : undefined;
  return (
    <label className={`x-choice x-choice--${props.kind}`}>
      <input
        type="checkbox"
        role={role}
        className="x-choice-input"
        checked={props.checked}
        disabled={props.disabled}
        aria-describedby={described}
        onChange={(event) => props.onChange(event.target.checked)}
      />
      <span className="x-choice-mark" aria-hidden="true">
        <Check className="x-icon x-icon--s x-choice-check" />
      </span>
      <span className="x-choice-text">
        <span className="x-choice-label">{props.label}</span>
        {props.hint && (
          <span id={hintId} className="x-choice-hint">
            {props.hint}
          </span>
        )}
      </span>
    </label>
  );
}

/** A setting that takes effect at once (role="switch"). */
export function Switch(props: ChoiceProps) {
  return <ChoiceRow {...props} kind="switch" />;
}

/** One of several independent choices, or a confirmation ("I have the right to use…"). */
export function Checkbox(props: ChoiceProps) {
  return <ChoiceRow {...props} kind="checkbox" />;
}
