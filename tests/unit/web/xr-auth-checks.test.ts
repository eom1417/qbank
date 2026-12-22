import { describe, expect, it } from 'vitest';
import {
  emailProblem,
  neededProblem,
  newPasswordProblem,
  termsProblem,
} from '../../../src/web/capabilities/identity/xr/auth-checks.js';

describe('new sign-in screens: checks before asking the server', () => {
  it('accepts an e-mail the contract accepts, and refuses one it does not', () => {
    expect(emailProblem('learner@example.test')).toBeUndefined();
    expect(emailProblem('  Learner@Example.test ')).toBeUndefined();
    expect(emailProblem('learner')).toBe('xr.auth.badEmail');
    expect(emailProblem('')).toBe('xr.auth.badEmail');
  });

  it('asks for a value that is empty or only spaces', () => {
    expect(neededProblem('x')).toBeUndefined();
    expect(neededProblem('   ')).toBe('xr.auth.needed');
  });

  it('holds a new password to the contract length', () => {
    expect(newPasswordProblem('')).toBe('xr.auth.needed');
    expect(newPasswordProblem('123456789')).toBe('xr.auth.short');
    expect(newPasswordProblem('1234567890')).toBeUndefined();
  });

  it('needs the terms accepted', () => {
    expect(termsProblem(true)).toBeUndefined();
    expect(termsProblem(false)).toBe('xr.auth.terms');
  });
});
