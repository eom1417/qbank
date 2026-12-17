import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import type {
  AiProvider,
  StructuredRequest,
} from '../../../src/server/capabilities/providers/index.js';
import {
  failureNote,
  remembering,
} from '../../../src/server/capabilities/sources/use-cases/run-memory.js';

const Reply = z.object({ letter: z.string() });

const request = (text: string): StructuredRequest<z.infer<typeof Reply>> => ({
  name: 'solve',
  capability: 'verify' as const,
  system: 'Solve.',
  parts: [{ type: 'text', text }],
  schema: Reply,
});

/** A provider that counts its calls and answers, or fails, as told. */
function counting(reply: { ok: true } | { ok: false; detail: string }) {
  const calls: string[] = [];
  const provider = {
    async generate(asked: StructuredRequest<unknown>) {
      calls.push(asked.name);
      if (!reply.ok) return { ok: false, failure: 'too_large', detail: reply.detail } as const;
      return {
        ok: true,
        value: { letter: 'A' },
        usage: { inputTokens: 5, outputTokens: 1 },
      } as const;
    },
  } as unknown as AiProvider;
  return { provider, calls };
}

/** An in-memory step cache. */
function memoryCache() {
  const kept = new Map<string, unknown>();
  return {
    kept,
    get: async (_owner: string, key: string) => (kept.has(key) ? { reply: kept.get(key) } : null),
    put: async (step: { key: string; reply: unknown }) => void kept.set(step.key, step.reply),
  };
}

const memoryOf = (cache: ReturnType<typeof memoryCache>) =>
  ({ ownerId: 'o1', model: 'm1', cache, now: () => new Date(0) }) as Parameters<
    typeof remembering
  >[1];

describe('a run remembers what it was answered (M41)', () => {
  it('asks a request once: a retry with the same request asks nothing again', async () => {
    const { provider, calls } = counting({ ok: true });
    const cache = memoryCache();
    const remembered = remembering(provider, memoryOf(cache));
    expect(await remembered.generate(request('Q1'))).toMatchObject({
      ok: true,
      value: { letter: 'A' },
    });
    expect(await remembered.generate(request('Q1'))).toMatchObject({
      ok: true,
      value: { letter: 'A' },
    });
    expect(calls).toEqual(['solve']);
  });

  it('asks again when the question changed, and never keeps a failure', async () => {
    const answered = counting({ ok: true });
    const cache = memoryCache();
    await remembering(answered.provider, memoryOf(cache)).generate(request('Q1'));
    await remembering(answered.provider, memoryOf(cache)).generate(request('Q1 changed'));
    expect(answered.calls).toHaveLength(2);
    const failing = counting({ ok: false, detail: 'over' });
    const empty = memoryCache();
    await remembering(failing.provider, memoryOf(empty)).generate(request('Q2'));
    expect(empty.kept.size).toBe(0);
  });

  it('asks again when a kept reply no longer fits the reply shape', async () => {
    const { provider, calls } = counting({ ok: true });
    const cache = memoryCache();
    const remembered = remembering(provider, memoryOf(cache));
    await remembered.generate(request('Q1'));
    for (const key of cache.kept.keys()) cache.kept.set(key, { wrong: true });
    await remembered.generate(request('Q1'));
    expect(calls).toHaveLength(2);
  });
});

describe('a run notes its first failure (M41)', () => {
  it('keeps the step, the model and the provider words of the first failure only', async () => {
    const notes = failureNote();
    const failing = notes.noting(
      counting({ ok: false, detail: 'solve: 57801 characters' }).provider,
      'm1',
    );
    await failing.generate(request('Q1'));
    await failing.generate({ ...request('Q2'), name: 'classify' });
    expect(notes.note()).toBe('solve · m1 · too_large: solve: 57801 characters');
  });

  it('notes nothing when every request is answered', async () => {
    const notes = failureNote();
    await notes.noting(counting({ ok: true }).provider, 'm1').generate(request('Q1'));
    expect(notes.note()).toBeNull();
  });
});
