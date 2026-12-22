import { useState } from 'react';
import { Button } from '../core/Button.js';
import { Dialog } from '../core/Dialog.js';
import { TriangleExclamationPoint } from '../core/icons.js';
import { useXrText } from '../i18n/text.js';
import { countsOf } from './map-model.js';
import type { MapCell, Mode } from './model.js';
import { NavigatorGrid } from './NavigatorGrid.js';

interface FinishReviewProps {
  open: boolean;
  mode: Mode;
  usesMark: boolean;
  cells: readonly MapCell[];
  current: number;
  unsaved: number;
  onClose(): void;
  /** Close the review and show these questions in the navigator, starting at the first. */
  onReview(filter: 'unanswered' | 'marked'): void;
  onGo(position: number): void;
  onFinish(): void;
}

function Counts({ cells, usesMark }: { cells: readonly MapCell[]; usesMark: boolean }) {
  const t = useXrText();
  const n = countsOf(cells);
  const rows = [
    [t('review.total'), n.all],
    [t('nav.answered'), n.answered],
    [t('nav.unanswered'), n.unanswered],
    [t(usesMark ? 'nav.marked' : 'nav.flagged'), n.marked],
  ] as const;
  return (
    <dl className="x-counts">
      {rows.map(([label, value]) => (
        <div key={label} className="x-count">
          <dt>{label}</dt>
          <dd className="x-tnum">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Footer(
  props: FinishReviewProps & { confirming: boolean; onConfirm(): void; onBack(): void },
) {
  const t = useXrText();
  const exam = props.mode === 'exam';
  const risky = exam && countsOf(props.cells).unanswered > 0;
  const words = props.confirming
    ? 'review.confirmSubmit'
    : exam
      ? 'review.submit'
      : 'review.finish';
  const finish = () => (exam && !props.confirming ? props.onConfirm() : props.onFinish());
  return (
    <>
      <Button variant="quiet" onClick={props.onBack}>
        {t('review.back', { n: props.current + 1 })}
      </Button>
      <Button variant={risky ? 'danger' : 'primary'} disabled={props.unsaved > 0} onClick={finish}>
        {t(words)}
      </Button>
    </>
  );
}

function Warnings({ props, confirming }: { props: FinishReviewProps; confirming: boolean }) {
  const t = useXrText();
  const unanswered = countsOf(props.cells).unanswered;
  const exam = props.mode === 'exam';
  return (
    <>
      {unanswered > 0 && (
        <p className="x-review-warn">
          <TriangleExclamationPoint className="x-icon" aria-hidden="true" />
          {t(exam ? 'review.warnExam' : 'review.warnTutor', { n: unanswered })}
        </p>
      )}
      {props.unsaved > 0 && (
        <p className="x-review-warn">{t('review.unsaved', { n: props.unsaved })}</p>
      )}
      {confirming && <p className="x-review-confirm">{t('review.final')}</p>}
    </>
  );
}

/**
 * The review before finishing: what is unanswered or marked, the map, and one clear final
 * action. Exam submission asks once more inside the same dialog; nothing loops.
 */
export function FinishReview(props: FinishReviewProps) {
  const t = useXrText();
  const [confirming, setConfirming] = useState(false);
  const n = countsOf(props.cells);
  const close = () => {
    setConfirming(false);
    props.onClose();
  };
  const footer = (
    <Footer
      {...props}
      confirming={confirming}
      onConfirm={() => setConfirming(true)}
      onBack={close}
    />
  );
  return (
    <Dialog
      open={props.open}
      onClose={close}
      title={t('review.title')}
      closeLabel={t('common.close')}
      variant="sheet"
      footer={footer}
    >
      <div className="x-review">
        <Counts cells={props.cells} usesMark={props.usesMark} />
        <Warnings props={props} confirming={confirming} />
        <div className="x-review-jump">
          <Button
            size="compact"
            disabled={n.unanswered === 0}
            onClick={() => props.onReview('unanswered')}
          >
            {t('review.unanswered')}
          </Button>
          <Button size="compact" disabled={n.marked === 0} onClick={() => props.onReview('marked')}>
            {t(props.usesMark ? 'review.marked' : 'review.flagged')}
          </Button>
        </div>
        <NavigatorGrid
          cells={props.cells}
          current={props.current}
          usesMark={props.usesMark}
          onGo={props.onGo}
        />
      </div>
    </Dialog>
  );
}
