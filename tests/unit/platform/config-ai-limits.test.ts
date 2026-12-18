import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../../src/server/platform/config/index.js';

/** A2: the scheduled measurement is opt-in with its own cap; the dispatch cap needs its ledger. */
const ACCOUNTS = { QBANK_MODE: 'accounts', DATABASE_URL: 'postgres://x@db/q' };

describe('AI limits of a server install (A2)', () => {
  it('keeps the weekly measurement off and uncapped dispatches unless configured', () => {
    const config = loadConfig(ACCOUNTS);
    expect(config.measure).toEqual({ enabled: false, maxRequests: 30 });
    expect(config.aiDispatch).toBeNull();
  });

  it('turns the measurement on only when asked, with its own cap', () => {
    const config = loadConfig({ ...ACCOUNTS, QBANK_AI_MEASURE: 'on', QBANK_AI_MEASURE_MAX: '6' });
    expect(config.measure).toEqual({ enabled: true, maxRequests: 6 });
  });

  it('counts dispatches in a ledger, and refuses a cap without one', () => {
    const capped = { ...ACCOUNTS, QBANK_AI_DISPATCH_CAP: '40' };
    expect(() => loadConfig(capped)).toThrow();
    const config = loadConfig({ ...capped, QBANK_AI_DISPATCH_LEDGER: '/data/ledger' });
    expect(config.aiDispatch).toEqual({ cap: 40, ledger: '/data/ledger' });
  });
});
