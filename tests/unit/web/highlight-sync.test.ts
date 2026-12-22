import { describe, expect, it } from 'vitest';
import {
  createHighlightSync,
  type SyncApi,
  type SyncedHighlight,
} from '../../../src/web/capabilities/study/engine/highlight-sync.js';

const ID = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const h = (n: number, start = 0, end = 4, color: SyncedHighlight['color'] = 'yellow') => ({
  id: ID(n),
  field: 'stem',
  start,
  end,
  color,
});

/** A fake server whose answers the test releases one by one, in any order. */
function fakeServer(initial: SyncedHighlight[] = []) {
  let rows = [...initial];
  const pending: { run(): void; fail(): void; label: string }[] = [];
  const later = <T>(label: string, work: () => T) =>
    new Promise<T>((resolve, reject) =>
      pending.push({ label, run: () => resolve(work()), fail: () => reject(new Error('down')) }),
    );
  const api: SyncApi = {
    load: () => later('load', () => [...rows]),
    add: (x) => later('add', () => void (rows = [...rows.filter((r) => r.id !== x.id), x])),
    change: (id, c) =>
      later('change', () => void (rows = rows.map((r) => (r.id === id ? { ...r, ...c } : r)))),
    remove: (id) => later('remove', () => void (rows = rows.filter((r) => r.id !== id))),
  };
  const settle = async (index = 0, ok = true) => {
    const [next] = pending.splice(index, 1);
    if (!next) throw new Error('nothing pending');
    if (ok) next.run();
    else next.fail();
    await new Promise((r) => setTimeout(r, 0));
  };
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const drain = async () => {
    await tick();
    while (pending.length) {
      await settle();
      await tick();
    }
  };
  return { api, pending, settle, drain, tick, rows: () => rows };
}

describe('highlight sync shows every change at once', () => {
  it('applies a change locally before any server answer', async () => {
    const server = fakeServer();
    const seen: SyncedHighlight[][] = [];
    const sync = createHighlightSync(server.api, (list) => seen.push(list));
    await server.drain();
    sync.set([h(1)]);
    expect(seen.at(-1)).toEqual([h(1)]);
    sync.set([]);
    expect(seen.at(-1)).toEqual([]);
    await server.drain();
    expect(server.rows()).toEqual([]);
  });

  it('sends writes one at a time, in the order they were made', async () => {
    const server = fakeServer();
    const sync = createHighlightSync(server.api, () => undefined);
    await server.drain();
    sync.set([h(1)]);
    sync.set([h(1, 0, 4, 'pink')]);
    sync.set([]);
    await server.tick();
    expect(server.pending.map((p) => p.label)).toEqual(['add']);
    await server.settle();
    await server.tick();
    expect(server.pending.map((p) => p.label)).toEqual(['change']);
    await server.drain();
    expect(server.rows()).toEqual([]);
  });
});

describe('highlight sync never brings back what was removed', () => {
  it('ignores a server list that answers after a newer local change', async () => {
    const server = fakeServer([h(1)]);
    const seen: SyncedHighlight[][] = [];
    const sync = createHighlightSync(server.api, (list) => seen.push(list));
    await server.drain();
    sync.set([h(1), h(2, 5, 8)]);
    await server.tick();
    await server.settle(0, false);
    await server.tick();
    expect(server.pending.map((p) => p.label)).toEqual(['load']);
    sync.set([h(2, 5, 8)]);
    await server.drain();
    // h2 was never saved: after the newer removal the screen shows what the server holds.
    expect(server.rows()).toEqual([]);
    expect(seen.at(-1)).toEqual([]);
  });

  it('treats removing an already removed highlight as done', async () => {
    const server = fakeServer([h(1)]);
    server.api.remove = () => Promise.reject(Object.assign(new Error('gone'), { status: 404 }));
    const errors: boolean[] = [];
    const sync = createHighlightSync(
      server.api,
      () => undefined,
      (failed) => errors.push(failed),
    );
    await server.drain();
    sync.set([]);
    await new Promise((r) => setTimeout(r, 0));
    expect(errors.at(-1) ?? false).toBe(false);
  });
});

describe('highlight sync recovers from a failed save', () => {
  it('reports the failure and returns to what the server holds', async () => {
    const server = fakeServer([h(1)]);
    const seen: SyncedHighlight[][] = [];
    const failures: boolean[] = [];
    const sync = createHighlightSync(
      server.api,
      (l) => seen.push(l),
      (f) => failures.push(f),
    );
    await server.drain();
    sync.set([h(1), h(2, 5, 8)]);
    expect(seen.at(-1)).toHaveLength(2);
    await server.tick();
    await server.settle(0, false);
    expect(failures.at(-1)).toBe(true);
    await server.drain();
    expect(seen.at(-1)).toEqual([h(1)]);
  });

  it('gives ids to new parts of a cut highlight before saving them', async () => {
    const server = fakeServer();
    const sync = createHighlightSync(server.api, () => undefined);
    await server.drain();
    sync.set([{ ...h(1), id: `${ID(1)}~` }]);
    await server.drain();
    expect(server.rows()[0]?.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('sends only the stored fields when the view carries extras (selection rect)', async () => {
    const server = fakeServer();
    const sync = createHighlightSync(server.api, () => undefined);
    await server.drain();
    sync.set([{ ...h(1), rect: { x: 1 } } as SyncedHighlight]);
    await server.drain();
    expect(server.rows()).toEqual([h(1)]);
  });
});
