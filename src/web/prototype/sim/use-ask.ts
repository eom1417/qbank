import { useState } from 'react';

export type AskState = 'idle' | 'working' | 'failed' | 'done';

interface Net {
  latency: number;
  takeFailure(): boolean;
}

/** One simulated request to the learner's provider: working, then done or failed. No real call. */
export function useAsk(net: Net) {
  const [state, setState] = useState<AskState>('idle');
  const ask = () => {
    const fails = net.takeFailure();
    setState('working');
    window.setTimeout(() => setState(fails ? 'failed' : 'done'), net.latency * 3);
  };
  return { state, ask, reset: () => setState('idle') };
}
