import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import type { AiProvider } from '../../../../src/server/capabilities/providers/index.js';
import type { StructuredResult } from '../../../../src/server/capabilities/providers/domain/ai-provider.js';
import {
  askBatch,
  askInParts,
} from '../../../../src/server/capabilities/sources/use-cases/ask-batch.js';

/** A provider that answers with the given results in order, counting its requests. */
function scripted(...results: StructuredResult<unknown>[]) {
  let asked = 0;
  const provider: AiProvider = {
    generate: <T>() => Promise.resolve(results[asked++] as StructuredResult<T>),
  };
  return { provider, asked: () => asked };
}

const request = {
  name: 'x',
  capability: 'verify' as const,
  system: 's',
  parts: [],
  schema: z.object({ ok: z.boolean() }),
};
const ok = { ok: true as const, value: { ok: true }, usage: null };

describe('asking a triage batch', () => {
  it('asks once more after a reply in the wrong shape or a dropped connection', async () => {
    for (const failure of ['invalid_output', 'unreachable'] as const) {
      const ai = scripted({ ok: false, failure }, ok);
      expect(await askBatch(ai.provider, request)).toEqual(ok);
      expect(ai.asked()).toBe(2);
    }
  });

  it('does not ask again after a refusal or an empty quota', async () => {
    const ai = scripted({ ok: false, failure: 'no_quota' }, ok);
    expect(await askBatch(ai.provider, request)).toEqual({ ok: false, failure: 'no_quota' });
    expect(ai.asked()).toBe(1);
  });
});

describe('a batch whose reply stays unreadable', () => {
  const broken = { ok: false as const, failure: 'invalid_output' as const };
  const request = (part: readonly string[]) => ({
    name: 'x',
    capability: 'verify' as const,
    system: part.join(),
    parts: [],
    schema: z.object({ ok: z.boolean() }),
  });

  it('is asked again in halves, and a question that stays unreadable is left alone', async () => {
    // The whole batch twice, then [a] twice, then [b] once.
    const ai = scripted(broken, broken, broken, broken, ok);
    const parts = await askInParts(ai.provider, ['a', 'b'], request);
    expect(parts).toEqual([
      { part: ['a'], reply: null, left: 'invalid_output' },
      { part: ['b'], reply: ok },
    ]);
  });

  it('stops at once on a refusal, without splitting', async () => {
    const ai = scripted({ ok: false, failure: 'no_quota' });
    const parts = await askInParts(ai.provider, ['a', 'b'], request);
    expect(parts).toEqual([{ part: ['a', 'b'], reply: { ok: false, failure: 'no_quota' } }]);
    expect(ai.asked()).toBe(1);
  });
});

describe('a batch larger than the provider takes (M41)', () => {
  const request = (part: readonly string[]) => ({
    name: 'x',
    capability: 'verify' as const,
    system: part.join(''),
    parts: [],
    schema: z.object({ ok: z.boolean() }),
  });
  /** Takes a request of at most `most` characters of system text; counts what it was sent. */
  function sized(most: number) {
    const sent: string[] = [];
    const provider: AiProvider = {
      fits: (r) => r.system.length <= most,
      generate: <T>(r: { system: string }) => {
        sent.push(r.system);
        return Promise.resolve(ok as StructuredResult<T>);
      },
    };
    return { provider, sent };
  }

  it('is split before it is sent, and every part that fits is asked once', async () => {
    const ai = sized(20);
    const items = ['a'.repeat(10), 'b'.repeat(10), 'c'.repeat(10), 'd'.repeat(10)];
    const parts = await askInParts(ai.provider, items, request);
    expect(ai.sent.every((text) => text.length <= 20)).toBe(true);
    expect(ai.sent).toHaveLength(2);
    expect(parts.flatMap((p) => p.part)).toEqual(items);
  });

  it('leaves one question too large to send as it was, untruncated and named', async () => {
    const ai = sized(20);
    const parts = await askInParts(ai.provider, ['x'.repeat(30), 'y'], request);
    expect(parts).toEqual([
      { part: ['x'.repeat(30)], reply: null, left: 'too_large' },
      { part: ['y'], reply: ok },
    ]);
    expect(ai.sent).toEqual(['y']);
  });

  it('splits a request the host refused as too large instead of sending it again', async () => {
    const ai = scripted({ ok: false, failure: 'too_large' }, ok, ok);
    const parts = await askInParts(ai.provider, ['a', 'b'], request);
    expect(ai.asked()).toBe(3);
    expect(parts.map((p) => p.reply)).toEqual([ok, ok]);
  });
});
