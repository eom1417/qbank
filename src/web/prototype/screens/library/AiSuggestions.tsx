import { useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Badge, ProgressUnknown } from '../../../design-system/components/xr/core/Feedback.js';
import { Sparkles } from '../../../design-system/components/xr/core/icons.js';
import { Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { useL } from '../../l10n.js';
import { useAsk } from '../../sim/use-ask.js';
import { useNet } from '../SessionScreen.js';
import { useDb } from '../../sim/db.js';
import type { Tag } from '../../sim/data-library.js';
import { assign } from '../../sim/library-actions.js';
import { catalogEntry } from '../../sim/data-library.js';

function Ask({ provider, failed, onAsk }: { provider: string; failed: boolean; onAsk(): void }) {
  const l = useL();
  const label = failed
    ? l(`Try ${provider} again`, `أعد المحاولة مع ${provider}`)
    : l(`Suggest with ${provider}`, `اقترح باستخدام ${provider}`);
  const note = failed
    ? l('No suggestions came back. Nothing changed.', 'لم تصل اقتراحات. لم يتغير شيء.')
    : l('Sends question text to this provider only.', 'يُرسل نص الأسئلة إلى هذا المزوّد فقط.');
  return (
    <div className="proto-actions">
      <Button icon={Sparkles} onClick={onAsk}>
        {label}
      </Button>
      <span className="proto-hint">{note}</span>
    </div>
  );
}

function Suggestion({
  id,
  tag,
  provider,
  onDismiss,
}: {
  id: string;
  tag: Tag;
  provider: string;
  onDismiss(): void;
}) {
  const l = useL();
  const actions = (
    <span className="proto-cell-actions">
      <Button size="compact" variant="primary" onClick={() => assign([id], tag.id)}>
        {l('Accept', 'اقبل')}
      </Button>
      <Button size="compact" variant="quiet" onClick={onDismiss}>
        {l('Dismiss', 'تجاهل')}
      </Button>
    </span>
  );
  const meta = (
    <Badge icon={Sparkles}>
      {l(`Suggested by ${provider} · simulated`, `اقتراح ${provider} · محاكاة`)}
    </Badge>
  );
  return <Row title={<bdi>{catalogEntry(id)?.printed ?? id}</bdi>} meta={meta} aside={actions} />;
}

/**
 * Classification suggestions from the learner's provider (simulated here: unclassified
 * questions are offered). Each is a suggestion with provenance until accepted.
 */
export function AiSuggestions({ tag, provider }: { tag: Tag; provider: string }) {
  const l = useL();
  const d = useDb();
  const { state, ask } = useAsk(useNet());
  const [dismissed, setDismissed] = useState<string[]>([]);
  const candidates = Object.entries(d.assignments)
    .filter(([id, tags]) => tags.length === 0 && !dismissed.includes(id))
    .map(([id]) => id);
  if (state === 'working')
    return <ProgressUnknown label={l(`Asking ${provider}…`, `جارٍ سؤال ${provider}…`)} />;
  if (state !== 'done') return <Ask provider={provider} failed={state === 'failed'} onAsk={ask} />;
  return (
    <Rows label={l('Suggestions', 'الاقتراحات')}>
      {candidates.map((id) => (
        <Suggestion
          key={id}
          id={id}
          tag={tag}
          provider={provider}
          onDismiss={() => setDismissed((x) => [...x, id])}
        />
      ))}
    </Rows>
  );
}
