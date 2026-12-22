import { useEffect, useState } from 'react';

/** The current time, refreshed every `ms` (the real app polls the server every 2 s). */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return now;
}
