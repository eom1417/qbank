import type { TagKind } from '../../../../../contracts/library.js';
import type { MessageKey } from '../../../../platform/i18n/i18n.js';

/** Each level's name (M51): subject or system, main category, subtopic. */
export const LEVEL_KEYS: Record<TagKind, MessageKey> = {
  system: 'xr.class.level.system',
  category: 'xr.class.level.category',
  subtopic: 'xr.class.level.subtopic',
};

/** A classification's level name; older topics have none. */
export const levelKey = (kind: TagKind | null): MessageKey =>
  kind ? LEVEL_KEYS[kind] : 'xr.class.level.none';
