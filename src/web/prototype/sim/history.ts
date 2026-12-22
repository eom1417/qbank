import type { ItemState } from '../../design-system/components/xr/study/model.js';
import { AUTHORED } from './fixtures.js';
import { freshItem, SECONDS_PER_QUESTION } from './rules.js';
import { drawIds, questionById, type SessionRecord } from './sessions.js';

const DAY = 86_400_000;

/** Deterministic answers for seeded history: right about `rate` of the time, a few skipped. */
function answer(id: string, i: number, seed: number, rate: number): ItemState {
  const q = questionById(id);
  const roll = (i * 37 + seed * 11) % 100;
  const item = { ...freshItem(), submitted: true, locked: true };
  if (roll >= 96) return item;
  if (roll < rate) return { ...item, chosen: [...q.reveal.correct] };
  const wrong = q.view.options.map((o) => o.letter).find((l) => !q.reveal.correct.includes(l));
  return { ...item, chosen: wrong ? [wrong] : [] };
}

type Seed = [daysAgo: number, mode: 'tutor' | 'exam', count: number, rate: number, title: string];
const SEEDS: Seed[] = [
  [52, 'tutor', 28, 48, 'Cardiology and renal review'],
  [45, 'tutor', 40, 55, 'General medicine'],
  [37, 'exam', 28, 52, 'Mixed: all banks'],
  [30, 'tutor', 40, 61, 'Cardiology and renal review'],
  [23, 'exam', 40, 64, 'Mixed: all banks'],
  [16, 'tutor', 28, 70, 'General medicine'],
  [9, 'exam', 40, 68, 'Mixed: all banks'],
  [2, 'tutor', 14, 74, 'Cardiology and renal review'],
];

/** Finished sessions over the last eight weeks: labelled simulated wherever they are shown. */
export function seedHistory(now: number): SessionRecord[] {
  const pool = AUTHORED.map((q) => q.view.id);
  return SEEDS.map(([daysAgo, mode, count, rate, title], seed) => {
    const startedAt = now - daysAgo * DAY;
    const ids = drawIds(pool, count);
    return {
      id: `hist-${seed + 1}`,
      kind: 'study',
      title,
      config: { mode, timing: mode === 'exam' ? 'total' : 'none', count },
      questionIds: ids,
      position: 0,
      items: ids.map((id, i) => answer(id, i, seed, rate)),
      finished: true,
      startedAt,
      questionStartedAt: startedAt,
      finishedAt: startedAt + count * SECONDS_PER_QUESTION * 700,
      roundId: null,
      linkId: null,
    };
  });
}
