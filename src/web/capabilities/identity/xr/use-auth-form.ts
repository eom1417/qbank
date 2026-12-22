import { useState, type FormEvent } from 'react';
import { useAction } from '../../../platform/forms/use-submit.js';
import type { MessageKey } from '../../../platform/i18n/i18n.js';
import type { AuthProblem } from './auth-checks.js';

type Problems = Record<string, AuthProblem | undefined>;

/**
 * One sign-in form: its own checks are shown after the first try, then the server's answer
 * (a field problem, or one message for the whole form) is shown as the server gave it.
 */
export function useAuthForm(problems: Problems, action: () => Promise<void>) {
  const [tried, setTried] = useState(false);
  const act = useAction(action);
  const blocked = Object.values(problems).some(Boolean);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTried(true);
    if (!blocked) void act.run();
  };
  const fieldError = (field: string): MessageKey | undefined =>
    (tried ? problems[field] : undefined) ?? act.fieldErrors[field];
  return { submit, fieldError, busy: act.busy, error: act.error };
}
