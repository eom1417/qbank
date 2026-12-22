/**
 * The learner's persistent Flag and Favourite on the shown question, set optimistically: the
 * button changes at once, the server confirms, and a failure puts it back and says so.
 */
import { useState } from 'react';
import type { ItemResponse } from '../../../../contracts/study.js';
import type { ToggleState } from '../../../design-system/components/xr/study/model.js';
import { setMark } from '../api.js';

type Persistent = 'flag' | 'fav';
type Pending = Partial<Record<Persistent, ToggleState>>;

const FIELD = { flag: 'flagged', fav: 'favorite' } as const;

export function useMarks(
  sessionId: string,
  item: ItemResponse | null,
  onSaved: (item: ItemResponse) => void,
) {
  const [pending, setPending] = useState<Record<number, Pending>>({});
  const [problem, setProblem] = useState(false);
  const position = item?.position ?? -1;
  const mine = pending[position] ?? {};
  const stateOf = (kind: Persistent): ToggleState =>
    mine[kind] ?? { on: item?.[FIELD[kind]] ?? false, status: 'idle' };
  const put = (kind: Persistent, value: ToggleState | undefined) =>
    setPending((all) => ({ ...all, [position]: { ...all[position], [kind]: value } }));
  const toggle = async (kind: Persistent) => {
    if (!item) return;
    const next = !stateOf(kind).on;
    put(kind, { on: next, status: 'pending' });
    try {
      const saved = await setMark(sessionId, item.position, { [FIELD[kind]]: next });
      onSaved({ ...item, flagged: saved.flagged, favorite: saved.favorite });
      put(kind, undefined);
      setProblem(false);
    } catch {
      put(kind, { on: !next, status: 'failed' });
      setProblem(true);
    }
  };
  const unsaved = Object.values(mine).filter((s) => s?.status === 'pending').length;
  return { flag: stateOf('flag'), fav: stateOf('fav'), toggle, unsaved, problem };
}
