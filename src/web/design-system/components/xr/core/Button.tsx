import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from './cx.js';
import type { LucideIcon } from './icons.js';
import './button.css';

type Variant = 'primary' | 'secondary' | 'quiet' | 'danger';
type Size = 'compact' | 'default' | 'study';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: LucideIcon | undefined;
  trailingIcon?: LucideIcon | undefined;
  children?: ReactNode;
}

/** A labelled action. One primary button per view; the rest are secondary or quiet. */
export function Button(props: ButtonProps) {
  const {
    variant = 'secondary',
    size = 'default',
    icon: Lead,
    trailingIcon: Trail,
    ...more
  } = props;
  const { className, children, type, ...rest } = more;
  return (
    <button
      {...rest}
      type={type === 'submit' ? 'submit' : 'button'}
      className={cx('x-btn', `x-btn--${variant}`, `x-btn--${size}`, className)}
    >
      {Lead && <Lead className="x-icon" aria-hidden="true" />}
      {children !== undefined && <span className="x-btn-label">{children}</span>}
      {Trail && <Trail className="x-icon x-icon--dir" aria-hidden="true" />}
    </button>
  );
}

type SaveStatus = 'idle' | 'pending' | 'failed';

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: LucideIcon;
  label: string;
  /** Shown next to the icon (wide layouts); the accessible name is always `label`. */
  showLabel?: boolean | undefined;
  /** A key hint shown in the tooltip, e.g. "F". */
  shortcut?: string | undefined;
  /** Toggle buttons report their state with aria-pressed. */
  pressed?: boolean | undefined;
  /** Colour family used when pressed. */
  tone?: 'accent' | 'flag' | 'mark' | 'fav' | undefined;
  status?: SaveStatus | undefined;
  size?: Size;
}

/** An icon control with an accessible name, a tooltip and optional toggle and save state. */
export function IconButton(props: IconButtonProps) {
  const { icon: Glyph, label, showLabel, shortcut, pressed, tone = 'accent', ...more } = props;
  const { status, className, size = 'default', ...rest } = more;
  return (
    <button
      {...rest}
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      data-tone={tone}
      data-status={status && status !== 'idle' ? status : undefined}
      className={cx('x-ibtn', `x-btn--${size}`, showLabel && 'x-ibtn--labelled', className)}
    >
      <Glyph className="x-icon" aria-hidden="true" />
      {showLabel && <span className="x-ibtn-label">{label}</span>}
      <span className="x-tip" aria-hidden="true">
        {label}
        {shortcut && <kbd className="x-kbd">{shortcut}</kbd>}
      </span>
    </button>
  );
}
