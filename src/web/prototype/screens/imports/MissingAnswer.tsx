import { Button } from '../../../design-system/components/xr/core/Button.js';
import {
  Badge,
  InlineStatus,
  ProgressUnknown,
} from '../../../design-system/components/xr/core/Feedback.js';
import { Sparkles } from '../../../design-system/components/xr/core/icons.js';
import { useL } from '../../l10n.js';
import { providerName, useDb } from '../../sim/db.js';
import { useAsk } from '../../sim/use-ask.js';
import { useNet } from '../SessionScreen.js';

function Suggested(props: { provider: string; onUse(): void; onDismiss(): void }) {
  const l = useL();
  return (
    <div className="proto-actions">
      <Badge icon={Sparkles}>
        {l(
          `${props.provider} suggests A · simulated, no real call`,
          `يقترح ${props.provider} الخيار A · محاكاة دون استدعاء`,
        )}
      </Badge>
      <Button size="compact" variant="primary" onClick={props.onUse}>
        {l('Use A', 'استخدم A')}
      </Button>
      <Button size="compact" variant="quiet" onClick={props.onDismiss}>
        {l('Dismiss', 'تجاهل')}
      </Button>
    </div>
  );
}

function Ask({ provider, failed, onAsk }: { provider: string; failed: boolean; onAsk(): void }) {
  const l = useL();
  return (
    <div className="proto-actions">
      <Button size="compact" icon={Sparkles} onClick={onAsk}>
        {failed
          ? l(`Try ${provider} again`, `أعد المحاولة مع ${provider}`)
          : l(`Suggest with ${provider}`, `اقترح باستخدام ${provider}`)}
      </Button>
      {failed ? (
        <InlineStatus tone="danger">
          {l('No suggestion came back. Nothing changed.', 'لم يصل اقتراح. لم يتغير شيء.')}
        </InlineStatus>
      ) : (
        <span className="proto-hint">
          {l('Sends this question to that provider only.', 'يُرسل هذا السؤال إلى ذلك المزوّد فقط.')}
        </span>
      )}
    </div>
  );
}

/**
 * Missing answer: an optional suggestion from the learner's provider. Simulated here, labelled
 * so, and never applied until the owner chooses it.
 */
export function MissingAnswer({ onUse }: { onUse(answer: string): void }) {
  const l = useL();
  const d = useDb();
  const { state, ask, reset } = useAsk(useNet());
  const provider = providerName(d.ai);
  if (!provider || !d.ai.capabilities['missing-answer'])
    return (
      <p className="proto-hint">
        {l(
          'AI help for missing answers is off. Turn it on in Settings › AI if you want suggestions.',
          'مساعدة الذكاء الاصطناعي للإجابات المفقودة متوقفة. فعّلها من الإعدادات › الذكاء الاصطناعي إن أردت اقتراحات.',
        )}
      </p>
    );
  if (state === 'working')
    return <ProgressUnknown label={l(`Asking ${provider}…`, `جارٍ سؤال ${provider}…`)} />;
  if (state === 'done')
    return <Suggested provider={provider} onUse={() => onUse('A')} onDismiss={reset} />;
  return <Ask provider={provider} failed={state === 'failed'} onAsk={ask} />;
}
