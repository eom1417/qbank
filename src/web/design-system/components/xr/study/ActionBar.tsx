import { Button } from '../core/Button.js';
import { ChevronLeft, ChevronRight, ListChecks } from '../core/icons.js';
import type { Layout } from '../core/use-layout.js';
import { useXrText } from '../i18n/text.js';
import './bars.css';

export type Primary = { kind: 'submit'; ready: boolean } | { kind: 'next' } | { kind: 'finish' };

interface ActionBarProps {
  layout: Layout;
  canBack: boolean;
  canForward: boolean;
  primary: Primary;
  onBack(): void;
  onForward(): void;
  onPrimary(): void;
}

function primaryLabel(primary: Primary, t: ReturnType<typeof useXrText>) {
  if (primary.kind === 'submit') return t('action.submit');
  if (primary.kind === 'finish') return t('action.finish');
  return t('action.next');
}

/** Previous · one primary action · Next. Arrows follow the reading direction of the UI. */
export function ActionBar(props: ActionBarProps) {
  const t = useXrText();
  const { primary, layout } = props;
  const labelled = layout !== 'phone';
  // When the primary button already says Next, the side arrow would repeat it.
  const echo = primary.kind === 'next';
  return (
    <nav className="x-action" aria-label={t('action.nav')}>
      <div className="x-action-row">
        <Button
          size="study"
          variant="quiet"
          icon={ChevronLeft}
          className="x-action-side x-dir-icon"
          aria-label={t('action.previous')}
          disabled={!props.canBack}
          onClick={props.onBack}
        >
          {labelled ? t('action.previous') : undefined}
        </Button>
        <Button
          size="study"
          variant="primary"
          className="x-action-primary"
          icon={primary.kind === 'finish' ? ListChecks : undefined}
          disabled={primary.kind === 'submit' && !primary.ready}
          onClick={props.onPrimary}
        >
          {primaryLabel(primary, t)}
        </Button>
        <Button
          size="study"
          variant="quiet"
          trailingIcon={ChevronRight}
          className={echo ? 'x-action-side x-action-side--echo' : 'x-action-side'}
          aria-label={t('action.next')}
          disabled={!props.canForward}
          onClick={props.onForward}
        >
          {labelled ? t('action.next') : undefined}
        </Button>
      </div>
    </nav>
  );
}
