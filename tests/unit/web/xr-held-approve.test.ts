import { afterEach, expect, it, vi } from 'vitest';
import { approveSafeOf, type HeldItem } from '../../../src/web/capabilities/sources/xr/use-held.js';

afterEach(() => vi.unstubAllGlobals());

const held = (id: string, bankId: string) => ({ id, bankId }) as HeldItem;

it('approves the safe ones bank by bank, only among the picked, and counts what is kept', async () => {
  const sent: [string, unknown][] = [];
  vi.stubGlobal('fetch', (url: string, init: { body: string }) => {
    const body = JSON.parse(init.body) as { questionIds: string[] };
    sent.push([url, body.questionIds]);
    const answer = { approved: 1, keptForReview: body.questionIds.length - 1 };
    return Promise.resolve(
      new Response(JSON.stringify(answer), { headers: { 'content-type': 'application/json' } }),
    );
  });
  const result = await approveSafeOf([held('a1', 'A'), held('b1', 'B'), held('a2', 'A')]);
  expect(result).toEqual({ approved: 2, kept: 1 });
  expect(sent).toEqual([
    ['/api/banks/A/review/approve-safe', ['a1', 'a2']],
    ['/api/banks/B/review/approve-safe', ['b1']],
  ]);
});
