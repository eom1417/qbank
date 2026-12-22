/**
 * The learner's highlights on session items, kept by a highlight sync per item for the life of
 * the session view: returning to a question shows its highlights at once, and a revealed
 * solution asks the server again (after any writes still on their way) for the explanation's.
 */
import { useEffect, useMemo, useState } from 'react';
import type { Highlight as ShownHighlight } from '../../../design-system/components/xr/study/model.js';
import { ApiError } from '../../../platform/api/client.js';
import { highlightsOf } from '../tools-api.js';
import { spanToDisplay, spanToRaw, type FieldLayout } from './fields.js';
import { createHighlightSync, type SyncApi, type SyncedHighlight } from './highlight-sync.js';

type Layouts = Record<string, FieldLayout>;
type Sync = ReturnType<typeof createHighlightSync>;
type Entry = { sync: Sync; listeners: Set<() => void>; failed: boolean };

/** Removing or changing what is already gone (a retry, another tab) is done, not a failure. */
const unlessGone = (error: unknown) => {
  if (!(error instanceof ApiError && error.code === 'not_found')) throw error;
};

function syncApi(sessionId: string, position: number): SyncApi {
  const api = highlightsOf(sessionId, position);
  return {
    load: async () => (await api.load()).highlights,
    add: (h) => api.add(h),
    change: (id, change) => api.change(id, change).catch(unlessGone),
    remove: (id) => api.remove(id).catch(unlessGone),
  };
}

/** One sync per item of one session view; dropped with the view. */
function entryFor(entries: Map<number, Entry>, sessionId: string, position: number) {
  const known = entries.get(position);
  if (known) return known;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());
  const entry: Entry = { listeners, failed: false, sync: null as unknown as Sync };
  entry.sync = createHighlightSync(syncApi(sessionId, position), notify, (failed) => {
    entry.failed = failed;
    notify();
  });
  entries.set(position, entry);
  return entry;
}

const toShown = (list: readonly SyncedHighlight[], layouts: Layouts): ShownHighlight[] =>
  list.flatMap((h) => {
    const layout = layouts[h.field];
    const span = layout ? spanToDisplay(layout, h) : null;
    return span ? [{ ...h, ...span }] : [];
  });

const toStored = (list: readonly ShownHighlight[], layouts: Layouts): SyncedHighlight[] =>
  list.flatMap((h) => {
    const layout = layouts[h.field];
    const span = layout ? spanToRaw(layout, h) : null;
    return span ? [{ ...h, ...span }] : [];
  });

/**
 * The shown item's highlights in shown offsets, set optimistically: `set` updates the screen
 * at once and the server after, in order. `solutionShown` refreshes the list when it changes.
 */
export function useItemHighlightSync(
  sessionId: string,
  position: number,
  layouts: Layouts,
  solutionShown: boolean,
) {
  const entries = useMemo(() => new Map<number, Entry>(), [sessionId]);
  const entry = position < 0 ? null : entryFor(entries, sessionId, position);
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!entry) return;
    const listener = () => setTick((n) => n + 1);
    entry.listeners.add(listener);
    return () => void entry.listeners.delete(listener);
  }, [entry]);
  useEffect(() => {
    if (entry && solutionShown) entry.sync.refresh();
  }, [entry, solutionShown]);
  const stored = entry?.sync.get() ?? [];
  const shown = useMemo(() => toShown(stored, layouts), [stored, layouts]);
  const set = (list: ShownHighlight[]) => entry?.sync.set(toStored(list, layouts));
  return { highlights: shown, set, failed: entry?.failed ?? false };
}
