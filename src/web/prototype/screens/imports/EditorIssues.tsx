import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Checkbox } from '../../../design-system/components/xr/core/Choice.js';
import { Badge, InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { CircleCheck } from '../../../design-system/components/xr/core/icons.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useL } from '../../l10n.js';
import type { Draft } from '../../sim/content.js';
import type { HeldReason } from '../../sim/data-imports.js';
import { pageReading, wordDiff } from '../../sim/editing.js';
import { MissingAnswer } from './MissingAnswer.js';
import { reasonFix, reasonName } from './reasons.js';

/** Reasons the owner settles by looking at the page (the rest settle from the fields). */
const CHECKED: readonly HeldReason[] = [
  'missing-figure',
  'ambiguous-link',
  'boundary',
  'order-table',
  'import-error',
  'reported',
];

export interface IssueProps {
  draft: Draft;
  open: readonly HeldReason[];
  onDraft(patch: Partial<Draft>): void;
  onResolve(reason: HeldReason): void;
}

function Fidelity({ draft, onDraft, onResolve }: IssueProps) {
  const l = useL();
  const reading = pageReading(draft.stem);
  return (
    <div className="proto-form">
      <p
        className="proto-diff"
        aria-label={l('Differences from the page reading', 'الفروق عن قراءة الصفحة')}
      >
        {wordDiff(draft.stem, reading).map((w, i) => (
          <span key={i} className="proto-diff-word" data-kind={w.kind}>
            {w.kind === 'added' && <span className="x-sr">{l('added: ', 'مضاف: ')}</span>}
            {w.kind === 'removed' && <span className="x-sr">{l('removed: ', 'محذوف: ')}</span>}
            {w.text}{' '}
          </span>
        ))}
      </p>
      <div className="proto-actions">
        <Button
          size="compact"
          variant="primary"
          onClick={() => {
            onDraft({ stem: reading });
            onResolve('fidelity');
          }}
        >
          {l('Apply the page reading', 'طبّق قراءة الصفحة')}
        </Button>
        <Button size="compact" onClick={() => onResolve('fidelity')}>
          {l('Keep the current text', 'أبقِ النص الحالي')}
        </Button>
      </div>
    </div>
  );
}

function Issue(props: IssueProps & { reason: HeldReason }) {
  const l = useL();
  const { reason } = props;
  return (
    <li className="proto-issue">
      <Badge tone="warning">{reasonName(reason, l)}</Badge>
      <p>{reasonFix(reason, l)}</p>
      {reason === 'fidelity' && <Fidelity {...props} />}
      {reason === 'missing-answer' && (
        <MissingAnswer onUse={(answer) => props.onDraft({ answer })} />
      )}
      {reason === 'duplicate' && (
        <a href="#/imports/quality?tab=duplicates">{l('Open Duplicates', 'افتح المكررات')}</a>
      )}
      {CHECKED.includes(reason) && (
        <Checkbox
          label={l('I checked this against the page', 'راجعت هذا مقابل الصفحة')}
          checked={false}
          onChange={() => props.onResolve(reason)}
        />
      )}
    </li>
  );
}

/** What still blocks the question, each with the one way to settle it. */
export function EditorIssues(props: IssueProps) {
  const l = useL();
  if (props.open.length === 0)
    return (
      <InlineStatus tone="quiet" icon={CircleCheck}>
        {l(
          'Nothing blocks this question. Saving makes it ready.',
          'لا شيء يعيق هذا السؤال. الحفظ يجعله جاهزًا.',
        )}
      </InlineStatus>
    );
  return (
    <PageSection title={l(`To resolve (${props.open.length})`, `للحل (${props.open.length})`)}>
      <ul className="proto-issues">
        {props.open.map((r) => (
          <Issue key={r} reason={r} {...props} />
        ))}
      </ul>
    </PageSection>
  );
}
