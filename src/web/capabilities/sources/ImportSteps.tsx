import type { StepReport } from '../../../contracts/sources.js';
import { Badge, MutedText, Row, Spinner } from '../../design-system/index.js';
import { useI18n, type MessageKey } from '../../platform/i18n/i18n.js';

const DETECTION = ['map', 'inspect', 'read', 'roles', 'link', 'check', 'assist', 'save'] as const;
/** The AI improvements (M41), each listed once it reported what it did or why not. */
const IMPROVEMENTS = [
  'improve',
  'verify',
  'topic_review',
  'explain_options',
  'update_notes',
  'classify',
  'duplicates',
] as const;

/** Detection steps once any ran (a re-check runs none), then the improvements that reported. */
function shownSteps(steps: readonly StepReport[]) {
  const has = (id: string) => steps.some((step) => step.step === id);
  const detected = DETECTION.some((id) => id !== 'assist' && has(id));
  return [
    ...DETECTION.filter((id) => detected || has(id)),
    ...IMPROVEMENTS.filter((id) => has(id)),
  ];
}
const MARK = { done: '✓', failed: '✗', skipped: '–', running: '…', pending: '·' } as const;

function Progress({ report, label }: { report: StepReport; label: string }) {
  if (report.status === 'running') {
    return (
      <Row>
        <Spinner label={label} />
        {report.total > 0 && <MutedText>{`${report.done} / ${report.total}`}</MutedText>}
      </Row>
    );
  }
  const counts = report.total > 0 ? `${report.done} / ${report.total}` : null;
  const text = [counts, report.note].filter(Boolean).join(' · ');
  return text ? <MutedText>{text}</MutedText> : null;
}

/** The detection steps (M39 §5) and the AI improvements (M41), on the import card and report. */
export function ImportSteps({ steps }: { steps: readonly StepReport[] }) {
  const { t } = useI18n();
  if (steps.length === 0) return null;
  return (
    <ul className="qb-list" aria-label={t('import.report.title')}>
      {shownSteps(steps).map((id) => {
        const report = steps.find((step) => step.step === id);
        const status = report?.status ?? 'pending';
        return (
          <li key={id} className="qb-list__item" data-status={status}>
            <Row>
              <Badge>{MARK[status]}</Badge>
              <span>{t(`import.step.${id}` as MessageKey)}</span>
              {report && <Progress report={report} label={t(`import.step.${id}` as MessageKey)} />}
            </Row>
          </li>
        );
      })}
    </ul>
  );
}
