import { useState } from 'react';
import type { CliLoginMethod, CliProvider } from '../../../contracts/providers.js';
import { CLI_METHODS, type CliLogin } from './cli-login.js';

/** A value typed once and sent as typed (trimmed); nothing is sent while it is blank. */
export function useTyped(send: (value: string) => unknown) {
  const [value, setValue] = useState('');
  const ready = value.trim() !== '';
  return { value, setValue, ready, send: () => void send(value.trim()) };
}

/**
 * The ways a provider's CLI signs in, the recommended one first: an API key asks for the key,
 * the others start at once.
 */
export function useMethodChoice(flow: CliLogin, cli: CliProvider) {
  const [keyForm, setKeyForm] = useState(false);
  const choose = (method: CliLoginMethod) =>
    method === 'codex.apiKey' ? setKeyForm(true) : void flow.start(method);
  const ways = CLI_METHODS[cli].map((method, index) => ({
    method,
    weight: index === 0 ? ('primary' as const) : ('secondary' as const),
    choose: () => choose(method),
  }));
  return { keyForm, ways };
}

/** Fields a provider asks for during a sign-in (an API key, an account id), by name. */
export function useFieldValues() {
  const [values, setValues] = useState<Record<string, string>>({});
  const set = (name: string, value: string) => setValues((all) => ({ ...all, [name]: value }));
  return { values, valueOf: (name: string) => values[name] ?? '', set };
}
