import type { AiTarget } from '../../../../contracts/providers.js';
import type { AiHostClient } from '../../../platform/ai-host/client.js';
import type { AiProvider } from '../domain/ai-provider.js';
import {
  permittedAi,
  withBudget,
  type AiPermits,
  type DispatchBudget,
} from '../domain/permitted-ai.js';
import { kitProvider } from './kit-ai.js';

interface InstanceSummary {
  instanceId: string;
  enabled: boolean;
  supportsTextGeneration?: boolean;
  models?: { slug: string }[];
}

/** A chosen model must be one the instance offers now; none chosen means its default. */
const offers = (instance: InstanceSummary, model: string | undefined) =>
  model === undefined || (instance.models ?? []).some((m) => m.slug === model);

/** The instance, when it exists in the kit and is on (a disabled one never runs a turn). */
async function usableInstance(client: AiHostClient, owner: string, target: AiTarget) {
  const state = await client.read('/state', owner).catch(() => null);
  const providers = ((state?.body as { providers?: InstanceSummary[] } | null)?.providers ??
    []) as InstanceSummary[];
  return providers.find(
    (p) =>
      p.instanceId === target.instanceId &&
      p.enabled &&
      p.supportsTextGeneration !== false &&
      offers(p, target.model),
  );
}

/**
 * What imports and the user's own AI actions need (sources' and study's `deps.ai`), served by the kit: open an
 * instance for an account, and a cost estimate. A subscription has no per-page price, so
 * nothing needs approval; the kit reports usage limits itself.
 */
export function kitImportAi(client: AiHostClient, budget?: DispatchBudget) {
  const capped = (provider: AiProvider) => (budget ? withBudget(provider, budget) : provider);
  return {
    /** The account's instance, sending only what `permits` allows (A2). */
    async openOwned(
      ownerId: string,
      target: AiTarget,
      permits: AiPermits,
    ): Promise<AiProvider | null> {
      const owner = `account:${ownerId}`;
      return (await usableInstance(client, owner, target))
        ? permittedAi(capped(kitProvider(client, owner, target)), permits)
        : null;
    },
    async estimateFor(ownerId: string, target: AiTarget) {
      const found = await usableInstance(client, `account:${ownerId}`, target);
      return found ? { needsApproval: false, reasons: [] as string[] } : null;
    },
  };
}
