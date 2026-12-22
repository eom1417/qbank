import { useId, type ReactNode } from 'react';
import './fields.css';

interface FieldFrame {
  label: string;
  /** Format, limits or consequence, shown under the control and linked to it. */
  hint?: ReactNode;
  /** A problem with the value; replaces nothing, shown under the hint. */
  error?: string | undefined;
}

function Frame(props: FieldFrame & { id: string; children: ReactNode }) {
  return (
    <div className="x-field">
      <label className="x-field-label" htmlFor={props.id}>
        {props.label}
      </label>
      {props.children}
      {props.hint && (
        <span id={`${props.id}-hint`} className="x-field-hint">
          {props.hint}
        </span>
      )}
      {props.error && (
        <span id={`${props.id}-error`} className="x-field-error" role="alert">
          {props.error}
        </span>
      )}
    </div>
  );
}

const describedBy = (id: string, frame: FieldFrame) =>
  [frame.hint ? `${id}-hint` : '', frame.error ? `${id}-error` : ''].filter(Boolean).join(' ') ||
  undefined;

interface TextFieldProps extends FieldFrame {
  value: string;
  onChange(value: string): void;
  type?: 'text' | 'email' | 'number' | 'time' | 'password' | 'datetime-local';
  placeholder?: string;
  disabled?: boolean | undefined;
  /** The browser's autofill hint (e.g. `current-password`), so password managers can help. */
  autoComplete?: string | undefined;
}

export function TextField(props: TextFieldProps) {
  const id = useId();
  return (
    <Frame {...props} id={id}>
      <input
        id={id}
        className="x-input"
        dir="auto"
        type={props.type ?? 'text'}
        autoComplete={props.autoComplete}
        value={props.value}
        placeholder={props.placeholder}
        disabled={props.disabled}
        aria-invalid={props.error ? true : undefined}
        aria-describedby={describedBy(id, props)}
        onChange={(event) => props.onChange(event.target.value)}
      />
    </Frame>
  );
}

export function TextArea(props: Omit<TextFieldProps, 'type'>) {
  const id = useId();
  return (
    <Frame {...props} id={id}>
      <textarea
        id={id}
        className="x-input"
        dir="auto"
        value={props.value}
        placeholder={props.placeholder}
        disabled={props.disabled}
        aria-describedby={describedBy(id, props)}
        onChange={(event) => props.onChange(event.target.value)}
      />
    </Frame>
  );
}

interface SelectOption<T extends string> {
  value: T;
  label: string;
}

interface SelectFieldProps<T extends string> extends FieldFrame {
  value: T;
  options: readonly SelectOption<T>[];
  onChange(value: T): void;
  disabled?: boolean | undefined;
}

/** The platform's own select: native pickers on phones, full keyboard support everywhere. */
export function SelectField<T extends string>(props: SelectFieldProps<T>) {
  const id = useId();
  const pick = (value: string) => {
    const found = props.options.find((o) => o.value === value);
    if (found) props.onChange(found.value);
  };
  return (
    <Frame {...props} id={id}>
      <select
        id={id}
        className="x-input x-select"
        value={props.value}
        disabled={props.disabled}
        aria-describedby={describedBy(id, props)}
        onChange={(event) => pick(event.target.value)}
      >
        {props.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Frame>
  );
}
