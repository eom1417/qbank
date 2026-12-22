/**
 * The optional "Explain with …" request after the answer (FR-08-005): offered only when the
 * learner has an AI provider on and signed in and the help switched on in Settings › AI, sent only when asked, and shown apart from the
 * book's explanation with the model that wrote it (labelled as generated).
 */
import { useState } from 'react';
import type { AiExplanationResponse } from '../../../../contracts/study.js';
import type {
  AssistRequest,
  Block,
  Reveal,
} from '../../../design-system/components/xr/study/model.js';
import {
  targetOfChoice,
  useAiChoices,
  useRememberedChoice,
} from '../../providers/ready-providers.js';
import { actionIsOn } from '../../providers/use-triage-choice.js';
import { explainWithAi } from '../api.js';

type Explained = Extract<AiExplanationResponse, { outcome: 'explained' }>;

const blocksOf = (reply: Explained): Block[] => [
  { kind: 'p', text: reply.explanation },
  ...reply.options.map((o): Block => ({ kind: 'p', text: `${o.letter}. ${o.why}` })),
  ...(reply.caveats ? [{ kind: 'p', text: reply.caveats } as Block] : []),
];

export function useSessionAssist(sessionId: string, position: number) {
  const choices = useAiChoices();
  const [choice] = useRememberedChoice('explain', choices, choices[0]?.value ?? '');
  const [state, setState] = useState<Record<number, AssistRequest['state']>>({});
  const [replies, setReplies] = useState<Record<number, Explained>>({});
  const label = choices.find((c) => c.value === choice)?.label ?? '';
  const request = (at: number) => {
    const target = targetOfChoice(choice);
    if (!target) return;
    setState((s) => ({ ...s, [at]: 'working' }));
    explainWithAi(sessionId, at, target).then(
      (reply) => {
        setState((s) => ({ ...s, [at]: reply.outcome === 'explained' ? 'idle' : 'failed' }));
        if (reply.outcome === 'explained') setReplies((r) => ({ ...r, [at]: reply }));
      },
      () => setState((s) => ({ ...s, [at]: 'failed' })),
    );
  };
  const assist: AssistRequest | undefined =
    label && actionIsOn('explain')
      ? { provider: label, state: state[position] ?? 'idle', request: () => request(position) }
      : undefined;
  const withAi = (reveal: Reveal | null): Reveal | null => {
    const reply = replies[position];
    if (!reveal || !reply) return reveal;
    return { ...reveal, ai: { provider: reply.generatedBy, blocks: blocksOf(reply) } };
  };
  return { assist, withAi };
}
