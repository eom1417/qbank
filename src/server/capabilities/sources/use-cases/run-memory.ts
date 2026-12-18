import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { AiProvider, StructuredRequest } from '../../providers/index.js';
import { stepKey, type StepCache } from '../adapters/step-cache.js';

// M41: what a run on saved questions remembers. Every answered request is kept in the step cache
// (7 days, `ai_step_cache`), so a retry or a re-check with the same questions, the same settings
// and the same model asks nothing again; a question whose text changed is a new request. The
// first failure is noted with its step, model and the provider's words for the job's report.

/** The request itself, as the provider would get it: any change in it is a new request. */
function fingerprintOf<T>(request: StructuredRequest<T>): string {
  const parts = request.parts.map((part) =>
    part.type === 'text' ? part.text : createHash('sha256').update(part.base64).digest('hex'),
  );
  const schema = JSON.stringify(z.toJSONSchema(request.schema));
  const whole = JSON.stringify([request.system, parts, schema, request.research === true]);
  return createHash('sha256').update(whole).digest('hex');
}

interface Memory {
  ownerId: string;
  model: string;
  cache: Pick<StepCache, 'get' | 'put'>;
  now(): Date;
}

/** The provider with the run's memory: a request answered before is answered from it. */
export function remembering(provider: AiProvider, memory: Memory): AiProvider {
  const keyOf = <T>(request: StructuredRequest<T>) =>
    stepKey({
      ownerId: memory.ownerId,
      lesson: request.name,
      lessonVersion: 0,
      promptVersion: 0,
      model: memory.model,
      stage: 'request',
      fingerprints: [fingerprintOf(request)],
    });
  return {
    ...(provider.fits ? { fits: provider.fits.bind(provider) } : {}),
    async generate<T>(request: StructuredRequest<T>) {
      const key = keyOf(request);
      const hit = await memory.cache.get(memory.ownerId, key, memory.now());
      const kept = hit ? request.schema.safeParse(hit.reply) : null;
      if (kept?.success) return { ok: true as const, value: kept.data, usage: null };
      const result = await provider.generate(request);
      if (!result.ok) return result;
      const tokens = result.usage ?? { inputTokens: 0, outputTokens: 0 };
      const step = { key, ownerId: memory.ownerId, lesson: request.name, model: memory.model };
      await memory.cache.put({ ...step, reply: result.value, ...tokens });
      return result;
    },
  };
}

/** The first failure of a run: its step, its model and why, with the provider's own words. */
export function failureNote() {
  let first: string | null = null;
  const noting = (provider: AiProvider, model: string): AiProvider => ({
    ...(provider.fits ? { fits: provider.fits.bind(provider) } : {}),
    async generate<T>(request: StructuredRequest<T>) {
      const result = await provider.generate(request);
      if (!result.ok && first === null) {
        const words = result.detail ? `: ${result.detail}` : '';
        first = `${request.name} · ${model} · ${result.failure}${words}`.slice(0, 400);
      }
      return result;
    },
  });
  return { noting, note: () => first };
}
