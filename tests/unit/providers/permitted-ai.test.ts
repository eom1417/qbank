import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  NO_ENHANCEMENTS,
  importPermits,
  type AiCapability,
} from '../../../src/contracts/ai-capabilities.js';
import type { AiProvider } from '../../../src/server/capabilities/providers/domain/ai-provider.js';
import {
  AiNotPermitted,
  permittedAi,
  withBudget,
} from '../../../src/server/capabilities/providers/domain/permitted-ai.js';
import {
  countedBudget,
  ledgerBudget,
} from '../../../src/server/capabilities/providers/adapters/dispatch-ledger.js';

// A2: the one boundary a request passes to reach the user's AI.
function recording() {
  const sent: string[] = [];
  const provider: AiProvider = {
    generate: (request) => {
      sent.push(request.name);
      return Promise.resolve({ ok: true, value: { ok: true } as never, usage: null });
    },
  };
  return { sent, provider };
}
const ask = (capability: AiCapability | readonly AiCapability[]) => ({
  name: `ask_${String(capability)}`,
  capability,
  system: 's',
  parts: [],
  schema: z.object({ ok: z.boolean() }),
});
const allows = (...features: AiCapability[]) => ({ allows: new Set(features) });

describe('a request to the user’s AI (A2)', () => {
  it('is sent only for an allowed feature, and refused loudly otherwise', async () => {
    const { sent, provider } = recording();
    const ai = permittedAi(provider, allows('verify'));
    await expect(ai.generate(ask('verify'))).resolves.toMatchObject({ ok: true });
    await expect(ai.generate(ask('polish'))).rejects.toBeInstanceOf(AiNotPermitted);
    expect(sent).toEqual(['ask_verify']);
  });

  it('serving two features is sent when either is allowed', async () => {
    const { sent, provider } = recording();
    await permittedAi(provider, allows('ocr')).generate(ask(['detect', 'ocr']));
    await expect(permittedAi(provider, allows()).generate(ask(['detect', 'ocr']))).rejects.toThrow(
      'detect+ocr',
    );
    expect(sent).toEqual(['ask_detect,ocr']);
  });

  it('is not sent once the job lost its claim', async () => {
    const { sent, provider } = recording();
    let owned = true;
    const ai = permittedAi(provider, { ...allows('verify'), stillOwned: () => owned });
    await ai.generate(ask('verify'));
    owned = false;
    await expect(ai.generate(ask('verify'))).resolves.toMatchObject({ ok: false });
    expect(sent).toHaveLength(1);
  });

  it('counts every request against its cap, and sends none past it', async () => {
    const { sent, provider } = recording();
    const ai = withBudget(provider, countedBudget(2));
    const replies = await Promise.all([1, 2, 3].map(() => ai.generate(ask('verify'))));
    expect(replies.map((reply) => reply.ok)).toEqual([true, true, false]);
    expect(sent).toHaveLength(2);
  });

  it('keeps the server cap in its ledger, so a restart sends no more than the cap', async () => {
    const ledger = join(mkdtempSync(join(tmpdir(), 'ledger-')), 'sent');
    const now = () => new Date('2026-12-17T21:00:00Z');
    const { sent, provider } = recording();
    await withBudget(provider, ledgerBudget(ledger, 2, now)).generate(ask('marks'));
    const restarted = withBudget(provider, ledgerBudget(ledger, 2, now));
    const replies = [await restarted.generate(ask('verify')), await restarted.generate(ask('ocr'))];
    expect(replies.map((reply) => reply.ok)).toEqual([true, false]);
    expect(sent).toHaveLength(2);
    expect(readFileSync(ledger, 'utf8')).toBe(
      '2026-12-17T21:00:00.000Z marks\n2026-12-17T21:00:00.000Z verify\n',
    );
  });
});

describe("an import's permits (A2)", () => {
  it('are only what the job chose; an older job’s missing choice is off', () => {
    expect([...importPermits(NO_ENHANCEMENTS)]).toEqual([]);
    const old = { ...NO_ENHANCEMENTS, verifyAnswers: true };
    expect([...importPermits(old)]).toEqual(['verify']);
    const chosen = { ...NO_ENHANCEMENTS, ocrCorrection: true, mapping: 'local' as const };
    expect([...importPermits(chosen)]).toEqual(['ocr']);
    expect(importPermits({ ...chosen, mapping: 'hybrid' }).has('map')).toBe(true);
  });
});
