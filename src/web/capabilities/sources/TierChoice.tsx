import type { ProviderView } from '../../../contracts/providers.js';
import type { ModelTier } from '../../../contracts/sources.js';
import { ChoiceList, MutedText } from '../../design-system/index.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { useOfferedTiers } from './use-offered-tiers.js';

interface TierChoiceProps {
  provider: ProviderView | undefined;
  tier: ModelTier;
  onTier(tier: ModelTier): void;
}

/** "Light (faster, cheaper)" or "Strong (most careful)", among the approved models only (Q14). */
export function TierChoice({ provider, tier, onTier }: TierChoiceProps) {
  const { t } = useI18n();
  const tiers = useOfferedTiers(provider, tier, onTier);
  if (!tiers) return null;
  if (tiers.length === 0) return <MutedText>{t('import.tier.none')}</MutedText>;
  return (
    <ChoiceList
      legend={t('import.tier.legend')}
      multiple={false}
      selected={[tier]}
      choices={tiers.map((value) => ({ value, label: t(`import.tier.${value}`) }))}
      onChange={([value]) => {
        if (value === 'light' || value === 'strong') onTier(value);
      }}
    />
  );
}
