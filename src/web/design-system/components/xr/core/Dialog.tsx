import { useEffect, useRef, type ReactNode } from 'react';
import { cx } from './cx.js';
import { X } from './icons.js';
import { useLayout } from './use-layout.js';
import './overlay.css';

interface DialogProps {
  open: boolean;
  onClose(): void;
  title: string;
  /** Hide the visible title (still named for assistive technology). */
  quietTitle?: boolean;
  closeLabel: string;
  /** center: decision dialog · sheet: bottom sheet on phone, centred elsewhere · full: media */
  variant?: 'center' | 'sheet' | 'drawer' | 'full';
  size?: 'small' | 'default';
  footer?: ReactNode;
  children: ReactNode;
}

/**
 * Modal surface on the native <dialog>: focus is trapped, Esc closes and focus returns to the
 * trigger. On phones, sheets slide from the bottom with a grabber and a close button.
 */
export function Dialog(props: DialogProps) {
  const { open, onClose, variant = 'center' } = props;
  const ref = useRef<HTMLDialogElement>(null);
  const layout = useLayout();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  const mode = variant === 'sheet' && layout !== 'phone' ? 'center' : variant;
  return (
    <dialog
      ref={ref}
      className={cx('x-dialog', `x-dialog--${mode}`, props.size === 'small' && 'x-dialog--small')}
      aria-label={props.title}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
    >
      {open && (
        <div className="x-dialog-frame">
          {mode === 'sheet' && <span className="x-grabber" aria-hidden="true" />}
          <header className={cx('x-dialog-head', props.quietTitle && 'x-dialog-head--quiet')}>
            <h2 className="x-dialog-title">{props.title}</h2>
            <button
              type="button"
              className="x-ibtn"
              aria-label={props.closeLabel}
              onClick={onClose}
            >
              <X className="x-icon" aria-hidden="true" />
            </button>
          </header>
          <div className="x-dialog-body">{props.children}</div>
          {props.footer && <footer className="x-dialog-foot">{props.footer}</footer>}
        </div>
      )}
    </dialog>
  );
}
