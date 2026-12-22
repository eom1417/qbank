import type { QuestionResponse } from '../../../../contracts/questions.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Checkbox } from '../../../design-system/components/xr/core/Choice.js';
import { Badge, InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { CircleCheck } from '../../../design-system/components/xr/core/icons.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { wordDiff } from '../../../platform/text/word-diff.js';
import { chooseReimport } from '../../duplicates/api.js';
import { acceptAiAnswer } from '../../review/api.js';
import { MissingAnswer } from './MissingAnswer.js';
import { pageChecked, settledBy, type Category } from './reasons.js';
import type { Editor } from './use-editor.js';
import type { SourceJob } from './use-source-job.js';

interface IssueProps {
  ed: Editor;
  jobs: SourceJob;
}

type DiffSegment = ReturnType<typeof wordDiff>[number];

const textOf = (q: { stem: string; options: readonly { letter: string; text: string }[] }) =>
  [q.stem, ...q.options.map((o) => `${o.letter}. ${o.text}`)].join('\n');

/** One word of the difference, said for screen readers when it was added or removed. */
function DiffPart({ part }: { part: DiffSegment }) {
  const { t } = useI18n();
  const added = part.kind === 'added';
  const removed = part.kind === 'removed';
  return (
    <span className="x-diff-word" data-kind={part.kind}>
      {added && <span className="x-sr">{t('xr.imp.fid.added')}</span>}
      {removed && <span className="x-sr">{t('xr.imp.fid.removed')}</span>}
      {part.text}
    </span>
  );
}

/** A re-import's different reading (FR-10-006) as a word difference: apply it or keep the text. */
function Fidelity({ ed }: { ed: Editor }) {
  const { t } = useI18n();
  const choose = useAction(async (use: 'new' | 'mine') =>
    ed.replace(await chooseReimport(ed.q.id, use), null),
  );
  const reading = ed.q.reimportText;
  if (!reading) return null;
  const parts = wordDiff(textOf(ed.q), textOf(reading));
  return (
    <div className="x-form">
      <p className="x-diff" aria-label={t('xr.imp.fid.label')}>
        {parts.map((part, i) => (
          <DiffPart key={i} part={part} />
        ))}
      </p>
      <div className="x-actions">
        <Button
          size="compact"
          variant="primary"
          disabled={choose.busy}
          onClick={() => void choose.run('new')}
        >
          {t('xr.imp.fid.apply')}
        </Button>
        <Button size="compact" disabled={choose.busy} onClick={() => void choose.run('mine')}>
          {t('xr.imp.fid.keep')}
        </Button>
      </div>
    </div>
  );
}

const isAiAnswer = (q: QuestionResponse) =>
  (q.provenance === 'ai_suggested' || q.provenance === 'ai_verified') &&
  !q.aiAccepted &&
  q.answers.length > 0;

/** The AI's suggested answer from the import (DEC-03): accepted only by the owner, badge kept. */
function AiAnswer({ ed }: { ed: Editor }) {
  const { t } = useI18n();
  const accept = useAction(async () => ed.replace(await acceptAiAnswer(ed.q.id), null));
  if (!isAiAnswer(ed.q)) return null;
  const answer = ed.q.answers.join(', ');
  return (
    <div className="x-actions">
      <Badge>{fill(t('xr.imp.ai.suggests'), { answer })}</Badge>
      <Button
        size="compact"
        variant="primary"
        disabled={accept.busy}
        onClick={() => void accept.run()}
      >
        {fill(t('xr.imp.ai.use'), { answer })}
      </Button>
      {accept.error && <InlineStatus tone="danger">{t(accept.error)}</InlineStatus>}
    </div>
  );
}

/** Whether the owner settles this kind by ticking that they checked it against the page. */
function checkable(c: Category, q: QuestionResponse) {
  const way = settledBy(c);
  if (way === 'approve') return true;
  return way === 'check' && (c === 'reported' || pageChecked(q.reviewReasons, c).length > 0);
}

function Issue({ ed, jobs, reason }: IssueProps & { reason: Category }) {
  const { t } = useI18n();
  return (
    <li className="x-issue">
      <Badge tone="warning">{t(`xr.imp.reason.${reason}`)}</Badge>
      <p>{t(`xr.imp.reason.${reason}.fix`)}</p>
      {reason === 'fidelity' && <Fidelity ed={ed} />}
      {reason === 'missing-answer' && <MissingAnswer jobs={jobs} />}
      {reason === 'answer-doubt' && <AiAnswer ed={ed} />}
      {reason === 'duplicate' && (
        <a href="/imports/quality?tab=duplicates">{t('xr.imp.dup.open')}</a>
      )}
      {checkable(reason, ed.q) && (
        <Checkbox label={t('xr.imp.checked')} checked={false} onChange={() => ed.resolve(reason)} />
      )}
    </li>
  );
}

/** What still holds the question, each with the one way to settle it. */
export function EditorIssues({ ed, jobs }: IssueProps) {
  const { t } = useI18n();
  if (ed.open.length === 0)
    return (
      <InlineStatus tone="quiet" icon={CircleCheck}>
        {t('xr.imp.ed.clear')}
      </InlineStatus>
    );
  return (
    <PageSection title={fill(t('xr.imp.ed.resolve'), { n: ed.open.length })}>
      <ul className="x-issues">
        {ed.open.map((r) => (
          <Issue key={r} reason={r} ed={ed} jobs={jobs} />
        ))}
      </ul>
    </PageSection>
  );
}
