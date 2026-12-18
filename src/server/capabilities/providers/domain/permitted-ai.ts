import { AiCapability } from '../../../../contracts/ai-capabilities.js';
import type { AiProvider, StructuredRequest } from './ai-provider.js';

// A2: the one place a request is let through to the user's AI. A request names the feature it
// serves; it is sent only when that feature is allowed, while its job still holds its claim, and
// within the run's dispatch budget. Nothing else may open the user's AI for an import.

/** What one run (an import job, or one action of the user's) may send. */
export interface AiPermits {
  allows: ReadonlySet<AiCapability>;
  /** Whether the job still holds its claim; a worker that lost it sends nothing more. */
  stillOwned?: () => boolean | Promise<boolean>;
  /** Counts every request actually sent (retries, escalations and fallbacks too). */
  budget?: DispatchBudget;
}

/** A shared count of sent requests with a hard cap; `take` false means: do not send. */
export interface DispatchBudget {
  take(capability: string): boolean;
}

/** A request the run may not send: a defect of the caller, so it fails loudly. */
export class AiNotPermitted extends Error {
  constructor(readonly capability: string) {
    super(`AI capability not permitted: ${capability}`);
    this.name = 'AiNotPermitted';
  }
}

const EVERY: ReadonlySet<AiCapability> = new Set(AiCapability.options);

type Served = StructuredRequest<unknown>['capability'];

const servedBy = (capability: Served): readonly AiCapability[] =>
  typeof capability === 'string' ? [capability] : capability;

/**
 * Refuses loudly what the run may not do, before anything is sent or reused: every feature the
 * request serves must be allowed (one refused feature refuses it all), and a step's saved reply
 * (its cache) is the AI's work too, so it is no way around a refused feature.
 */
export function assertPermitted(allows: ReadonlySet<AiCapability>, capability: Served) {
  const served = servedBy(capability);
  if (!served.every((feature) => allows.has(feature))) throw new AiNotPermitted(served.join('+'));
}

/** Every request through `provider` counts against `budget`; none is sent past it (C). */
export function withBudget(provider: AiProvider, budget: DispatchBudget): AiProvider {
  return permittedAi(provider, { allows: EVERY, budget });
}

/** The provider as this run may use it. */
export function permittedAi(provider: AiProvider, permits: AiPermits): AiProvider {
  return {
    ...(provider.fits ? { fits: provider.fits.bind(provider) } : {}),
    async generate(request) {
      assertPermitted(permits.allows, request.capability);
      const served = servedBy(request.capability).join('+');
      if (permits.stillOwned && !(await permits.stillOwned()))
        return { ok: false, failure: 'unexpected', detail: 'the import was taken by another run' };
      if (permits.budget && !permits.budget.take(served))
        return { ok: false, failure: 'no_permission', detail: 'AI request budget reached' };
      return provider.generate(request);
    },
  };
}
