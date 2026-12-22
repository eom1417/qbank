import type { DuplicatePair } from '../../../../contracts/duplicates.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import {
  InlineStatus,
  ProgressUnknown,
} from '../../../design-system/components/xr/core/Feedback.js';
import { Combine } from '../../../design-system/components/xr/core/icons.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { bookTitle } from '../book-title.js';
import { decidePair, fetchPairs } from '../../duplicates/api.js';
import { fetchBanks } from '../../library/api.js';
import { diffWords, type DiffWord } from './diff-words.js';

function Word({ word }: { word: DiffWord }) {
  if (!word.differs) return <span>{word.text}</span>;
  const strong = word.strong || undefined;
  return (
    <mark className="x-diff-word" data-strong={strong}>
      {word.text}
    </mark>
  );
}

/** Words in `text` missing from `other` are marked; "except"-type words are emphasised (FR-10). */
function Diff({ text, other }: { text: string; other: string }) {
  const words = diffWords(text, other);
  return (
    <p className="x-diff">
      {words.map((w, i) => (
        <Word key={i} word={w} />
      ))}
    </p>
  );
}

function Pair({ pair, onDecided }: { pair: DuplicatePair; onDecided(): void }) {
  const { t } = useI18n();
  const { a, b } = pair;
  const printed = (side: DuplicatePair['a']) => {
    const alike = a.fileName === b.fileName && a.number === b.number;
    const number = fill(t(alike ? 'xr.imp.held.no' : 'xr.q.no'), {
      n: side.number,
      page: side.page,
    });
    return a.fileName === b.fileName ? number : `${number} · ${bookTitle(side.fileName)}`;
  };
  const act = useAction(async (decision: Parameters<typeof decidePair>[1]) => {
    await decidePair(pair.id, decision);
    onDecided();
  });
  return (
    <PageSection title={`${printed(a)} · ${printed(b)}`}>
      <div className="x-compare">
        <div>
          <strong>{printed(a)}</strong>
          <Diff text={a.stem} other={b.stem} />
        </div>
        <div>
          <strong>{printed(b)}</strong>
          <Diff text={b.stem} other={a.stem} />
        </div>
      </div>
      <p className="x-hint">{t('xr.imp.dup.marked')}</p>
      <div className="x-actions">
        <Button disabled={act.busy} onClick={() => void act.run({ decision: 'kept_both' })}>
          {t('xr.imp.dup.keep')}
        </Button>
        <Button
          variant="quiet"
          disabled={act.busy}
          onClick={() => void act.run({ decision: 'excluded', questionId: a.id })}
        >
          {fill(t('xr.imp.dup.exclude'), { n: printed(a) })}
        </Button>
        {act.error && <InlineStatus tone="danger">{t(act.error)}</InlineStatus>}
      </div>
    </PageSection>
  );
}

async function loadPairs() {
  const { banks } = await fetchBanks();
  const lists = await Promise.all(banks.map((b) => fetchPairs(b.id)));
  return lists.flatMap((l) => l.pairs).filter((p) => p.decision === null);
}

/** Duplicates: undecided pairs side by side with differing words marked; keep both or exclude one. */
export function Duplicates() {
  const { t } = useI18n();
  const { state, reload } = useQuery(loadPairs);
  if (state.status === 'loading') return <ProgressUnknown label={t('xr.imp.loading')} />;
  if (state.status === 'error') return <EmptyState icon={Combine} title={t(state.error)} />;
  if (state.data.length === 0) return <EmptyState icon={Combine} title={t('xr.imp.dup.none')} />;
  return (
    <>
      {state.data.map((pair) => (
        <Pair key={pair.id} pair={pair} onDecided={reload} />
      ))}
    </>
  );
}
