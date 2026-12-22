/**
 * One study item's highlights kept in step with the server, optimistically: every change shows
 * at once, writes go out one at a time in the order they were made, and a server answer never
 * replaces a newer local change (so a removed highlight cannot come back). A failed write is
 * reported and the item returns to what the server holds.
 */
export type HighlightColour = 'yellow' | 'green' | 'blue' | 'pink';

export interface SyncedHighlight {
  id: string;
  field: string;
  start: number;
  end: number;
  color: HighlightColour;
}

type Change = Partial<Pick<SyncedHighlight, 'start' | 'end' | 'color'>>;

export interface SyncApi {
  load(): Promise<SyncedHighlight[]>;
  add(highlight: SyncedHighlight): Promise<unknown>;
  change(id: string, change: Change): Promise<unknown>;
  remove(id: string): Promise<unknown>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Parts of a cut highlight arrive with made-up ids; the server needs real ones. */
const withIds = (list: readonly SyncedHighlight[]) =>
  list.map((h) => (UUID.test(h.id) ? h : { ...h, id: crypto.randomUUID() }));

const changeOf = (before: SyncedHighlight, after: SyncedHighlight): Change | null => {
  const change: Change = {};
  if (before.start !== after.start) change.start = after.start;
  if (before.end !== after.end) change.end = after.end;
  if (before.color !== after.color) change.color = after.color;
  return Object.keys(change).length ? change : null;
};

/** Only what the server stores; the view may carry extras such as the selection's box. */
const stored = ({ id, field, start, end, color }: SyncedHighlight): SyncedHighlight => ({
  id,
  field,
  start,
  end,
  color,
});

/** The writes that turn `before` into `after`. */
function writesFor(api: SyncApi, before: readonly SyncedHighlight[], after: SyncedHighlight[]) {
  const old = new Map(before.map((h) => [h.id, h]));
  const kept = new Set(after.map((h) => h.id));
  const writes: (() => Promise<unknown>)[] = [];
  for (const h of before) if (!kept.has(h.id)) writes.push(() => removeOnce(api, h.id));
  for (const h of after) {
    const was = old.get(h.id);
    const change = was ? changeOf(was, h) : null;
    if (!was) writes.push(() => api.add(stored(h)));
    else if (change) writes.push(() => api.change(h.id, change));
  }
  return writes;
}

/** Removing what is already gone (a retry, another tab) is done, not a failure. */
const removeOnce = (api: SyncApi, id: string) =>
  api.remove(id).catch((error: unknown) => {
    if ((error as { status?: number }).status !== 404) throw error;
  });

interface State {
  list: SyncedHighlight[];
  /** Local changes made so far: a server list answered after a newer one is not shown. */
  edits: number;
  queue: Promise<unknown>;
  failed: boolean;
}

/** The ordered writes, the failure report and the reconciliation with the server's list. */
function writer(
  api: SyncApi,
  state: State,
  show: (list: SyncedHighlight[]) => void,
  onFailed: (failed: boolean) => void,
) {
  const report = (now: boolean) => {
    if (state.failed !== now) onFailed(now);
    state.failed = now;
  };
  /** Used only when no local change was made meanwhile; otherwise asked again afterwards. */
  const reload = (): Promise<void> => {
    const at = state.edits;
    return api.load().then((server) => {
      if (at === state.edits) return show(server);
      state.queue = state.queue.then(reload);
    });
  };
  const enqueue = (write: () => Promise<unknown>) => {
    state.queue = state.queue.then(write).then(
      () => report(false),
      () => {
        report(true);
        state.queue = state.queue.then(reload).catch(() => undefined);
      },
    );
  };
  const refresh = () => {
    state.queue = state.queue.then(reload).catch(() => report(true));
  };
  return { enqueue, refresh };
}

export function createHighlightSync(
  api: SyncApi,
  onList: (list: SyncedHighlight[]) => void,
  onFailed: (failed: boolean) => void = () => undefined,
) {
  const state: State = { list: [], edits: 0, queue: Promise.resolve(), failed: false };
  const show = (next: SyncedHighlight[]) => {
    state.list = next;
    onList(next);
  };
  const { enqueue, refresh } = writer(api, state, show, onFailed);
  refresh();
  return {
    set(next: readonly SyncedHighlight[]) {
      const after = withIds(next);
      const writes = writesFor(api, state.list, after);
      state.edits += 1;
      show(after);
      writes.forEach(enqueue);
    },
    get: () => state.list,
    /** Asks the server again once the writes on their way are done (e.g. a solution shown). */
    refresh,
  };
}
