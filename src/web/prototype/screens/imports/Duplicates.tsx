import { Button } from '../../../design-system/components/xr/core/Button.js';
import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import { Combine } from '../../../design-system/components/xr/core/icons.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useL } from '../../l10n.js';
import { useDb } from '../../sim/db.js';
import type { HeldQuestion } from '../../sim/data-imports.js';
import { updateHeld } from '../../sim/import-actions.js';

/** Words in `a` missing from `b` are marked; "except"-type words are emphasised (FR-10). */
function Diff({ text, other }: { text: string; other: string }) {
  const theirs = new Set(other.toLowerCase().split(/[\s.,:;?]+/));
  return (
    <p className="proto-diff">
      {text.split(/(\s+)/).map((word, i) => {
        const differs = word.trim() && !theirs.has(word.toLowerCase().replace(/[.,:;?]+$/, ''));
        if (!differs) return <span key={i}>{word}</span>;
        return (
          <mark
            key={i}
            className="proto-diff-word"
            data-strong={/except|not|least/i.test(word) || undefined}
          >
            {word}
          </mark>
        );
      })}
    </p>
  );
}

function Pair({ a, b }: { a: HeldQuestion; b: HeldQuestion }) {
  const l = useL();
  const keep = () => {
    updateHeld(a.id, { status: 'ready', reasons: a.reasons.filter((r) => r !== 'duplicate') });
    updateHeld(b.id, { status: 'ready', reasons: b.reasons.filter((r) => r !== 'duplicate') });
  };
  return (
    <PageSection title={`${a.printed} · ${b.printed}`}>
      <div className="proto-compare">
        <div>
          <strong>{a.printed}</strong>
          <Diff text={a.stem} other={b.stem} />
        </div>
        <div>
          <strong>{b.printed}</strong>
          <Diff text={b.stem} other={a.stem} />
        </div>
      </div>
      <p className="proto-hint">
        {l(
          'The marked words differ. One asks for the exception, so they may both be right to keep.',
          'الكلمات المعلَّمة مختلفة. أحدهما يسأل عن الاستثناء، فقد يصح الإبقاء على الاثنين.',
        )}
      </p>
      <div className="proto-actions">
        <Button onClick={keep}>{l('Keep both', 'أبقِ الاثنين')}</Button>
        <Button variant="quiet" onClick={() => updateHeld(a.id, { status: 'excluded' })}>
          {l(`Exclude ${a.printed}`, `استبعد ${a.printed}`)}
        </Button>
      </div>
    </PageSection>
  );
}

/** Duplicates: pairs side by side with differing words marked; keep both or exclude one. */
export function Duplicates() {
  const l = useL();
  const d = useDb();
  const pairs = d.held
    .filter((h) => h.pairOf && h.status === 'held')
    .map((a) => ({ a, b: d.held.find((x) => x.id === a.pairOf) }))
    .filter((p): p is { a: HeldQuestion; b: HeldQuestion } => p.b !== undefined);
  if (pairs.length === 0)
    return <EmptyState icon={Combine} title={l('No duplicates to review', 'لا مكررات للمراجعة')} />;
  return (
    <>
      {pairs.map(({ a, b }) => (
        <Pair key={a.id} a={a} b={b} />
      ))}
    </>
  );
}
