import type { L } from '../../l10n.js';
import type { Tag } from '../../sim/data-library.js';

export function levelName(tag: Tag, l: L) {
  if (tag.level === 'system') return l('Subject or system', 'مادة أو جهاز');
  if (tag.level === 'category') return l('Main category', 'فئة رئيسية');
  return l('Subtopic', 'موضوع فرعي');
}
