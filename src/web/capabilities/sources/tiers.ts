import type { ProviderView } from '../../../contracts/providers.js';
import type { ApprovedModelsResponse, ModelTier } from '../../../contracts/sources.js';

const TIERS: readonly ModelTier[] = ['light', 'strong'];

/** The tiers this instance can run: those with an approved model it offers (Q14). */
export function offeredTiers(
  approved: ApprovedModelsResponse,
  provider: ProviderView | undefined,
): ModelTier[] {
  const offered = new Set(provider?.models.map((model) => model.slug) ?? []);
  return TIERS.filter((tier) =>
    Object.values(approved.kinds).some((kind) => kind[tier].some((m) => offered.has(m))),
  );
}
