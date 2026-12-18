import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import type { AiProvider } from '../../../../src/server/capabilities/providers/index.js';
import {
  askAll,
  firstById,
} from '../../../../src/server/capabilities/sources/use-cases/ask-batch.js';

const Reply = z.object({ notes: z.array(z.object({ id: z.string() })) });
type Reply = z.infer<typeof Reply>;

/** A provider that always replies with these ids, whatever it was asked. */
const replying = (ids: string[]): AiProvider => ({
  generate: <T>() =>
    Promise.resolve({
      ok: true as const,
      value: { notes: ids.map((id) => ({ id })) } as T,
      usage: null,
    }),
});

const request = () => ({
  name: 'notes',
  capability: 'verify' as const,
  system: 's',
  parts: [],
  schema: Reply,
});
/** Uses the items the reply names ("q1" is the first), each reply entry once. */
const use = async (part: readonly string[], value: Reply) =>
  firstById(value.notes).flatMap((note) => part[Number(note.id.slice(1)) - 1] ?? []);

describe('counting what a reply answered (M41)', () => {
  it('counts a repeated id once, and a missing or unknown one as left', async () => {
    const items = ['a', 'b', 'c', 'd'];
    const tally = await askAll(replying(['q1', 'q1', 'q2', 'q9', 'qx']), items, request, use, 4);
    expect(tally).toEqual({ answered: 2, left: 2, failure: null });
  });

  it('never counts more answered than were asked', async () => {
    const tally = await askAll(replying(['q1', 'q2', 'q1', 'q2']), ['a', 'b'], request, use, 2);
    expect(tally).toEqual({ answered: 2, left: 0, failure: null });
  });

  it('keeps the first entry of a repeated id', () => {
    expect(
      firstById([
        { id: 'q1', n: 1 },
        { id: 'q1', n: 2 },
        { id: 'q2', n: 3 },
      ]),
    ).toEqual([
      { id: 'q1', n: 1 },
      { id: 'q2', n: 3 },
    ]);
  });
});
