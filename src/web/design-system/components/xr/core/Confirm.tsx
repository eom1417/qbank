import type { ReactNode } from 'react';
import { Button } from './Button.js';
import { Dialog } from './Dialog.js';

interface ConfirmProps {
  open: boolean;
  title: string;
  /** What will happen and what will not (e.g. "Questions stay; 37 lose this classification"). */
  children: ReactNode;
  confirm: string;
  cancel: string;
  /** Danger styles the confirming action; it is never the default focus. */
  tone?: 'default' | 'danger';
  /** The decision is not complete yet (e.g. an empty name). */
  disabled?: boolean | undefined;
  onConfirm(): void;
  onClose(): void;
}

/** A decision with its consequence spelled out; Cancel first, the action last. */
export function ConfirmDialog(props: ConfirmProps) {
  const footer = (
    <>
      <Button onClick={props.onClose}>{props.cancel}</Button>
      <Button
        variant={props.tone === 'danger' ? 'danger' : 'primary'}
        disabled={props.disabled}
        onClick={() => {
          props.onConfirm();
          props.onClose();
        }}
      >
        {props.confirm}
      </Button>
    </>
  );
  return (
    <Dialog
      open={props.open}
      onClose={props.onClose}
      title={props.title}
      closeLabel={props.cancel}
      size="small"
      footer={footer}
    >
      {props.children}
    </Dialog>
  );
}
