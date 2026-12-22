import { Email, SignUpRequest } from '../../../../contracts/identity.js';

/**
 * What the new sign-in screens say before asking the server (S-02). The server still checks
 * everything; these use the contracts' own rules so the two never disagree.
 */
export type AuthProblem = 'xr.auth.badEmail' | 'xr.auth.needed' | 'xr.auth.short' | 'xr.auth.terms';

export function emailProblem(email: string): AuthProblem | undefined {
  return Email.safeParse(email).success ? undefined : 'xr.auth.badEmail';
}

export function neededProblem(value: string): AuthProblem | undefined {
  return value.trim() === '' ? 'xr.auth.needed' : undefined;
}

/** A new password: missing, or shorter than the contract allows. */
export function newPasswordProblem(password: string): AuthProblem | undefined {
  if (password === '') return 'xr.auth.needed';
  return SignUpRequest.shape.password.safeParse(password).success ? undefined : 'xr.auth.short';
}

export function termsProblem(accepted: boolean): AuthProblem | undefined {
  return accepted ? undefined : 'xr.auth.terms';
}
