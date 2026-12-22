import { useState } from 'react';
import type {
  AssistRequest,
  Block,
  Reveal,
} from '../../design-system/components/xr/study/model.js';
import { change, providerName, useDb } from './db.js';
import { baseId } from './sessions.js';

type L = (en: string, ar: string) => string;

/** Words that say plainly no model was asked: this is never presented as provider output. */
function simulatedBlocks(provider: string, l: L): Block[] {
  return [
    {
      kind: 'p',
      text: l(
        `Simulated output. No AI provider was called. In the real app, ${provider} would return an explanation of this question here, kept apart from the source and labelled as generated.`,
        `مخرجات محاكاة. لم يُستدعَ أي مزوّد ذكاء اصطناعي. في التطبيق الحقيقي يعيد ${provider} شرحًا لهذا السؤال هنا، منفصلًا عن المصدر وموسومًا بأنه مُولَّد.`,
      ),
    },
  ];
}

interface Net {
  latency: number;
  takeFailure(): boolean;
}

/**
 * The optional "Explain with {provider}" request. Offered only when the learner chose a
 * connected provider and turned the explanation capability on (both off by default).
 */
export function useAssist(net: Net, l: L) {
  const d = useDb();
  const [state, setState] = useState<Record<string, AssistRequest['state']>>({});
  const provider = providerName(d.ai);
  const request = (id: string) => {
    const fails = net.takeFailure();
    setState((s) => ({ ...s, [id]: 'working' }));
    window.setTimeout(() => {
      setState((s) => ({ ...s, [id]: fails ? 'failed' : 'idle' }));
      if (!fails)
        change((x) => ({
          ...x,
          ai: { ...x.ai, explanations: { ...x.ai.explanations, [id]: true } },
        }));
    }, net.latency * 3);
  };
  const assistFor = (questionId: string): AssistRequest | undefined => {
    const id = baseId(questionId);
    if (!provider || !d.ai.capabilities.explain) return undefined;
    return { provider, state: state[id] ?? 'idle', request: () => request(id) };
  };
  /** Adds the simulated explanation to the reveal once it was requested. */
  const withAi = (questionId: string, reveal: Reveal | null): Reveal | null => {
    const id = baseId(questionId);
    if (!reveal || reveal.ai || !provider || !d.ai.explanations[id]) return reveal;
    const label = `${provider} · ${l('simulated, no real call', 'محاكاة دون استدعاء حقيقي')}`;
    return { ...reveal, ai: { provider: label, blocks: simulatedBlocks(provider, l) } };
  };
  return { assistFor, withAi };
}
