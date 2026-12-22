import { useEffect, useMemo } from 'react';
import type { ProviderView } from '../../../contracts/providers.js';
import type { ModelTier } from '../../../contracts/sources.js';
import { useQuery } from '../../platform/api/use-query.js';
import { fetchApprovedModels } from './api.js';
import { offeredTiers } from './tiers.js';

/**
 * The tiers the provider can run (Q14), or null while the approved models load. A tier it cannot
 * run is never sent: the first one it can run is chosen instead.
 */
export function useOfferedTiers(
  provider: ProviderView | undefined,
  tier: ModelTier,
  onTier: (tier: ModelTier) => void,
): ModelTier[] | null {
  const { state } = useQuery(fetchApprovedModels);
  const tiers = useMemo(
    () => (state.status === 'ready' ? offeredTiers(state.data, provider) : []),
    [state, provider],
  );
  const first = tiers[0];
  useEffect(() => {
    if (first && !tiers.includes(tier)) onTier(first);
  }, [first, tier, tiers, onTier]);
  return state.status === 'ready' ? tiers : null;
}
