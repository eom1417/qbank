import { en } from '../../platform/i18n/catalog-en.js';
import type { MessageKey } from '../../platform/i18n/i18n.js';

const known = (key: string): key is MessageKey => key in en;

/** A code's words when the catalog has them; an unknown code (a newer server) as it is. */
export function said(t: (key: MessageKey) => string, prefix: string, code: string) {
  const key = `${prefix}.${code}`;
  return known(key) ? t(key) : code;
}
