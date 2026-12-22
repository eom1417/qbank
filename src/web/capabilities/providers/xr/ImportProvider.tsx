import { SelectField } from '../../../design-system/components/xr/core/Inputs.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { useTriageChoice } from '../use-triage-choice.js';

/**
 * Which signed-in AI provider an import may use, or none (kept on this browser, DEC-33).
 * Choosing one turns nothing on: each kind of help is switched on at the import itself.
 */
export function ImportProvider() {
  const { t } = useI18n();
  const { choice, change, providers } = useTriageChoice();
  if (providers.length === 0) return null;
  const options = [
    { value: '', label: t('import.ai.none') },
    ...providers.map((p) => ({ value: p.instanceId, label: p.displayName ?? p.instanceId })),
  ];
  return (
    <SelectField
      label={t('import.ai.label')}
      value={choice.instanceId}
      options={options}
      onChange={(instanceId) => change({ instanceId })}
    />
  );
}
