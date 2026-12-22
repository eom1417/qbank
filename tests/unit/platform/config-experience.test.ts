import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../../src/server/platform/config/index.js';

/** BE-15: a deploy changes nothing for anyone until the owner turns the new experience on. */
const ACCOUNTS = { QBANK_MODE: 'accounts', DATABASE_URL: 'postgres://x@db/q' };

describe('new experience switch', () => {
  it('is off unless the install sets it', () => {
    expect(loadConfig(ACCOUNTS).newExperience).toBe('off');
  });

  it('reads opt_in and on, and refuses anything else', () => {
    expect(loadConfig({ ...ACCOUNTS, QBANK_NEW_EXPERIENCE: 'opt_in' }).newExperience).toBe(
      'opt_in',
    );
    expect(loadConfig({ ...ACCOUNTS, QBANK_NEW_EXPERIENCE: 'on' }).newExperience).toBe('on');
    expect(() => loadConfig({ ...ACCOUNTS, QBANK_NEW_EXPERIENCE: 'yes' })).toThrow();
  });
});
