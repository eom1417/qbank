import type { MessageKey } from '../../../platform/i18n/i18n.js';

/** A help article: its words in the catalogue (`xr.help.a.<id>.title|body`), and where it leads. */
export interface Article {
  id: string;
  href: string;
}

const a = (id: string, href: string): Article => ({ id, href });

export const titleKey = (x: Article) => `xr.help.a.${x.id}.title` as MessageKey;
export const bodyKey = (x: Article) => `xr.help.a.${x.id}.body` as MessageKey;

/** Only what the app does today: each statement is checked against the real behaviour. */
export const ARTICLES: readonly Article[] = [
  a('modes', '/study'),
  a('timing', '/study'),
  a('highlight', '/study'),
  a('import', '/imports'),
  a('held', '/imports/quality'),
  a('retention', '/library'),
  a('sharing', '/sharing'),
  a('ai', '/settings?section=ai'),
  a('insights', '/analytics'),
];
