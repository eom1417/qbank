import { useEffect, useState } from 'react';
import { Clock } from '../core/icons.js';
import { useXrText } from '../i18n/text.js';

const pad = (n: number) => String(n).padStart(2, '0');

/** h:mm:ss or m:ss, always Western digits for stable width. */
function clockText(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/**
 * Time left (timed exam, server deadline) or time spent (Tutor). It renders itself every
 * second so the question content never re-renders for the clock.
 */
export function Timer({
  deadline,
  startedAt,
}: {
  deadline?: number | undefined;
  startedAt: number;
}) {
  const t = useXrText();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const left = deadline !== undefined ? deadline - now : null;
  const value = left !== null ? clockText(left) : clockText(now - startedAt);
  const low = left !== null && left < 5 * 60 * 1000;
  return (
    <span
      className="x-timer x-tnum"
      data-low={low ? true : undefined}
      role="timer"
      aria-label={
        left !== null ? t('timer.left', { time: value }) : t('timer.spent', { time: value })
      }
    >
      <Clock className="x-icon x-icon--s" aria-hidden="true" />
      {value}
    </span>
  );
}
