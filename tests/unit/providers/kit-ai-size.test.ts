import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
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
