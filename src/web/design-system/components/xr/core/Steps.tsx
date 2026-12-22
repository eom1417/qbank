import type { ReactNode } from 'react';
import { Check, CircleDashed, CircleX, LoaderCircle, Minus, type LucideIcon } from './icons.js';
import './steps.css';

export type StepState = 'done' | 'now' | 'todo' | 'failed' | 'off';

export interface Step {
  id: string;
  label: string;
  state: StepState;
  /** "34 of 196 pages", a reason, or "Off" for an optional capability. */
  detail?: ReactNode;
  /** Words for the state, read with the label (never colour or icon alone). */
  stateLabel: string;
}

const ICONS: Record<StepState, LucideIcon> = {
  done: Check,
  now: LoaderCircle,
  todo: CircleDashed,
  failed: CircleX,
  off: Minus,
};

/** A process as ordered steps (import stages): done, running, waiting, failed or off. */
export function Steps(props: { label: string; steps: readonly Step[]; compact?: boolean }) {
  return (
    <ol className={props.compact ? 'x-steps x-steps--compact' : 'x-steps'} aria-label={props.label}>
      {props.steps.map((step) => {
        const Glyph = ICONS[step.state];
        return (
          <li key={step.id} className="x-step" data-state={step.state}>
            <Glyph className="x-icon x-icon--s x-step-icon" aria-hidden="true" />
            <span className="x-step-label">{step.label}</span>
            <span className="x-sr">, {step.stateLabel}</span>
            {step.detail && !props.compact && <span className="x-step-detail">{step.detail}</span>}
          </li>
        );
      })}
    </ol>
  );
}
