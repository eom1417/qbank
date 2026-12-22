import { useI18n } from '../../../platform/i18n/i18n.js';
import { wordDiff } from '../../../platform/text/word-diff.js';

type DiffSegment = ReturnType<typeof wordDiff>[number];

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

/** Two texts as one word difference: what `after` added and removed. */
export function WordDiff({
  before,
  after,
  label,
}: {
  before: string;
  after: string;
  label: string;
}) {
  return (
    <p className="x-diff" aria-label={label}>
      {wordDiff(before, after).map((part, i) => (
        <DiffPart key={i} part={part} />
      ))}
    </p>
  );
}
