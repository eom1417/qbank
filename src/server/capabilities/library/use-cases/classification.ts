import { classKey, type ClassEntry, type TagResponse } from '../../../../contracts/library.js';
import type { LibraryDeps } from './banks.js';

// M51: the classifications a classifier's reply names, made real on the account's tags. A name
// already in use (any case or spacing, or another name of it) is that classification, kept as
// it is: its level and place are the owner's. A new name gets its level and its parent.

function namesOf(tags: readonly TagResponse[]) {
  const byKey = new Map<string, string>();
  for (const tag of tags) byKey.set(classKey(tag.name), tag.id);
  for (const tag of tags)
    for (const alias of tag.aliases)
      if (!byKey.has(classKey(alias))) byKey.set(classKey(alias), tag.id);
  return byKey;
}

interface Run {
  deps: LibraryDeps;
  ownerId: string;
  byKey: Map<string, string>;
  /** Classifications this run created, with the parents it gave them. */
  made: Map<string, string[]>;
}

/** Gives a classification this run made one more parent (a subtopic under two categories). */
async function linkMade(run: Run, id: string, parentId: string | undefined) {
  const parents = run.made.get(id);
  if (!parents || !parentId || parents.includes(parentId)) return;
  parents.push(parentId);
  await run.deps.tags.update({ ownerId: run.ownerId, id }, { parentIds: parents });
}

async function ensureOne(run: Run, entry: ClassEntry) {
  const key = classKey(entry.name);
  const parentId = entry.parent ? run.byKey.get(classKey(entry.parent)) : undefined;
  const existing = run.byKey.get(key);
  if (existing) return linkMade(run, existing, parentId);
  const id = run.deps.newId();
  const made = await run.deps.tags.insert({
    ...{ id, name: entry.name.trim().replace(/\s+/g, ' '), kind: entry.kind },
    ...{ ownerId: run.ownerId, createdAt: run.deps.clock.now() },
  });
  if (made === 'name_taken') {
    // Made meanwhile by another run: that classification, as it is.
    const taken = namesOf(await run.deps.tags.list(run.ownerId)).get(key);
    if (taken) run.byKey.set(key, taken);
    return;
  }
  run.byKey.set(key, id);
  run.made.set(id, []);
  await linkMade(run, id, parentId);
}

/** The classifications the entries name, created when missing: name key → id. */
export async function ensureClassification(
  deps: LibraryDeps,
  ownerId: string,
  entries: readonly ClassEntry[],
): Promise<Map<string, string>> {
  const run: Run = {
    deps,
    ownerId,
    byKey: namesOf(await deps.tags.list(ownerId)),
    made: new Map(),
  };
  for (const entry of entries) await ensureOne(run, entry);
  return run.byKey;
}
