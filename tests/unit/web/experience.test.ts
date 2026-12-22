import { describe, expect, it } from 'vitest';
import type { AccountResponse } from '../../../src/contracts/identity.js';
import { usesNewExperience } from '../../../src/web/platform/preferences/experience.js';

const account = (experience: 'auto' | 'classic' | 'new') =>
  ({ preferences: { experience } }) as AccountResponse;

describe('which frontend an account sees (BE-15)', () => {
  it('is always classic when the server switched the new one off', () => {
    expect(usesNewExperience('off', account('new'))).toBe(false);
  });
  it('follows the account’s own choice when the server allows it', () => {
    expect(usesNewExperience('opt_in', account('new'))).toBe(true);
    expect(usesNewExperience('on', account('classic'))).toBe(false);
  });
  it('defaults to the server’s switch', () => {
    expect(usesNewExperience('opt_in', account('auto'))).toBe(false);
    expect(usesNewExperience('on', account('auto'))).toBe(true);
  });
  it('is classic until the account and the server are known', () => {
    expect(usesNewExperience(null, account('new'))).toBe(false);
    expect(usesNewExperience('on', null)).toBe(false);
  });
});
