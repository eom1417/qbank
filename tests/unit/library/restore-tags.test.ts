import { describe, expect, it } from 'vitest';
import type { LibraryDeps } from '../../../src/server/capabilities/library/use-cases/banks.js';
import { restoreTags } from '../../../src/server/capabilities/library/use-cases/portability.js';

/** An account whose tag "Cardiology" is made by another run between our list and our insert. */
function racing() {
  const saved: { id: string; name: string }[] = [];
  let listed = 0;
  const tags = {
    list: async () => (listed++ === 0 ? [] : saved),
    insert: async (tag: { id: string; name: string }) => {
      saved.push({ id: 'theirs', name: 'cardiology' });
      return tag.name.toLowerCase() === 'cardiology'
        ? ('name_taken' as const)
        : ('created' as const);
    },
  };
  const deps = { tags, newId: () => 'ours', clock: { now: () => new Date(0) } };
  return deps as unknown as LibraryDeps;
}

describe('tags made at the same time by two runs (M41)', () => {
  it('maps the name to the tag the other run saved, never to an unsaved id', async () => {
    const ids = await restoreTags(racing(), 'owner', ['Cardiology']);
    expect(ids.get('cardiology')).toBe('theirs');
  });
});
