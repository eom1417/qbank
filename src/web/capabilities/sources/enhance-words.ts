import type { Enhancements } from '../../../contracts/ai-capabilities.js';
import type { MessageKey } from '../../platform/i18n/i18n.js';

/** The improvements a job made, in words (DEC-34): options completed to a count, then each switch. */
export function enhanceWords(enhance: Enhancements, t: (key: MessageKey) => string) {
  const switches = (Object.keys(enhance) as (keyof Enhancements)[]).filter(
    (key) => key !== 'completeOptions' && enhance[key] === true,
  );
  const count = enhance.completeOptions;
  return [
    ...(count > 0 ? [`${t('enhance.completeOptions.to')} ${count}`] : []),
    ...switches.map((key) => t(`enhance.${key}` as MessageKey)),
  ];
}
