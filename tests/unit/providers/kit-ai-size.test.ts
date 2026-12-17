import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  cleanWords,
  HOST_PROMPT_LIMIT,
  kitProvider,
} from '../../../src/server/capabilities/providers/adapters/kit-ai.js';
import type { AiHostClient } from '../../../src/server/platform/ai-host/client.js';

/** A host that records what it was asked and answers as told. */
function host(status: number, body: unknown) {
  const asked: string[] = [];
  const client = {
    ask: (input: { prompt: string }) => {
      asked.push(input.prompt);
      return Promise.resolve({ status, body });
    },
  } as unknown as AiHostClient;
  return { client, asked };
}

const request = (text: string) => ({
  name: 'solve_questions',
  capability: 'verify' as const,
  system: 's',
  parts: [{ type: 'text' as const, text }],
  schema: z.object({ ok: z.boolean() }),
});

describe('the kit adapter and the AI host size limit (M41)', () => {
  it('knows the same limit as the AI host', () => {
    const route = readFileSync('ai-host/src/turns/route.ts', 'utf8');
    const limit = /prompt: Schema\.String[^\n]*isMaxLength\(([\d_]+)\)/.exec(route)?.[1];
    expect(Number(limit?.replace(/_/g, ''))).toBe(HOST_PROMPT_LIMIT);
  });

  it('never sends a request over the limit, and says so as too_large', async () => {
    const fake = host(200, { text: '{"ok":true}' });
    const provider = kitProvider(fake.client, 'account:x', { instanceId: 'i' });
    const big = request('x'.repeat(HOST_PROMPT_LIMIT));
    expect(provider.fits?.(big)).toBe(false);
    const reply = await provider.generate(big);
    expect(reply).toMatchObject({ ok: false, failure: 'too_large' });
    expect(fake.asked).toHaveLength(0);
    expect(await provider.generate(request('small'))).toMatchObject({ ok: true });
  });

  it("keeps the host's words when it refused a request before asking", async () => {
    const fake = host(400, {
      error: { _tag: 'InvalidInput', message: 'The question does not match.' },
    });
    const provider = kitProvider(fake.client, 'account:x', { instanceId: 'i' });
    expect(await provider.generate(request('small'))).toEqual({
      ok: false,
      failure: 'unexpected',
      detail: 'The question does not match.',
    });
  });
});

describe("a provider's words kept for the report (M41)", () => {
  it('keeps the reason and hides addresses, keys, tokens and URL queries', () => {
    const words =
      'Rate limit for owner@example.com: Bearer abc.def.ghi sk-ant-api03-ABCDEFGHIJKL at https://api.example.com/v1?key=XYZ';
    const kept = cleanWords(words);
    expect(kept).toContain('Rate limit for [email]');
    expect(kept).toContain('https://api.example.com/v1');
    for (const secret of ['owner@example.com', 'abc.def.ghi', 'sk-ant-api03', 'key=XYZ'])
      expect(kept).not.toContain(secret);
    expect(cleanWords('prompt: 57801 characters, over 38000')).toBe(
      'prompt: 57801 characters, over 38000',
    );
  });
});
