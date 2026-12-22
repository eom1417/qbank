export type TimingKind = 'none' | 'total' | 'per_question';

/** The timing sent to the server: minutes become seconds for a total time. */
export function timingOf(kind: TimingKind, amount: number) {
  if (kind === 'none') return { kind } as const;
  return {
    kind,
    seconds: kind === 'total' ? Math.max(1, amount) * 60 : Math.max(10, amount),
  } as const;
}
