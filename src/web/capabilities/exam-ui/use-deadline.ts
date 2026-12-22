import { useEffect, useState } from 'react';

/** Half a second after zero, so the server's own clock has surely run out too. */
const AFTER_ZERO_MS = 500;

/**
 * When the time runs out, by this browser's clock, from the seconds the server said are left;
 * at zero `onZero` asks the server, whose own clock decides. `key` restarts the count (a new
 * question under per-question timing). `onZero` must be stable (useCallback).
 */
export function useDeadline(secondsLeft: number | null, onZero: () => void, key?: unknown) {
  const [deadline, setDeadline] = useState<number | undefined>(undefined);
  useEffect(() => {
    if (secondsLeft === null) return setDeadline(undefined);
    setDeadline(Date.now() + secondsLeft * 1000);
    const timer = window.setTimeout(onZero, secondsLeft * 1000 + AFTER_ZERO_MS);
    return () => window.clearTimeout(timer);
  }, [secondsLeft, key, onZero]);
  return deadline;
}
