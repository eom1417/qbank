import { useState } from 'react';
import { errorMessageKey, fieldMessageKeys } from '../api/messages.js';
import type { MessageKey } from '../i18n/i18n.js';

interface SubmitState {
  busy: boolean;
  error: MessageKey | null;
  fieldErrors: Record<string, MessageKey>;
}

const IDLE: SubmitState = { busy: false, error: null, fieldErrors: {} };

/** Shared async action (a button or a form): one run at a time, honest error and field messages. */
export function useAction<A extends unknown[]>(action: (...args: A) => Promise<void>) {
  const [state, setState] = useState<SubmitState>(IDLE);
  async function run(...args: A) {
    if (state.busy) return;
    setState({ ...IDLE, busy: true });
    try {
      await action(...args);
      setState(IDLE);
    } catch (error) {
      setState({
        busy: false,
        error: errorMessageKey(error),
        fieldErrors: fieldMessageKeys(error),
      });
    }
  }
  return { ...state, run };
}
