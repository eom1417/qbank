import type { AiProvider } from '../../src/server/capabilities/providers/domain/ai-provider.js';

/** A provider that answers every request and keeps each request's name, in order. */
export function recording() {
  const sent: string[] = [];
  const provider: AiProvider = {
    generate: (request) => {
      sent.push(request.name);
      return Promise.resolve({ ok: true, value: { ok: true } as never, usage: null });
    },
  };
  return { sent, provider };
}
