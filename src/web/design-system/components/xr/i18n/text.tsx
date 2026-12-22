import { createContext, useContext, type ReactNode } from 'react';
import { en, type XrKey } from './en.js';

export type XrMessages = Record<XrKey, string>;
type Vars = Record<string, string | number>;

const TextContext = createContext<XrMessages>(en);

/** Supplies the workspace's words in the UI language (Arabic or English). */
export function XrTextProvider({
  messages,
  children,
}: {
  messages: XrMessages;
  children: ReactNode;
}) {
  return <TextContext.Provider value={messages}>{children}</TextContext.Provider>;
}

/** `t('nav.of', { n: 3 })` → the message with `{n}` filled in. */
export function useXrText() {
  const messages = useContext(TextContext);
  return (key: XrKey, vars?: Vars) =>
    vars
      ? messages[key].replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? ''))
      : messages[key];
}

export type { XrKey };
