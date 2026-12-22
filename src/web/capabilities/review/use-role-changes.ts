import { useState } from 'react';
import type { PageReadingResponse } from '../../../contracts/review.js';

export type ReadUnit = PageReadingResponse['pages'][number]['units'][number];

/**
 * The owner's unsaved role changes on the page as read (Q26): the selected unit, the roles it
 * may take, each unit's role now, and the changes as the re-assembly sends them.
 */
export function useRoleChanges(reading: PageReadingResponse) {
  const [selected, setSelected] = useState<string | null>(null);
  const [changes, setChanges] = useState<Record<string, string>>({});
  const unit =
    reading.pages.flatMap((page) => page.units).find((u) => u.unitId === selected) ?? null;
  const setRole = (role: string) => {
    if (unit) setChanges((previous) => ({ ...previous, [unit.unitId]: role }));
  };
  return {
    selected,
    setSelected,
    unit,
    setRole,
    roleOf: (u: ReadUnit) => changes[u.unitId] ?? u.role,
    choices: unit?.kind === 'text_line' ? reading.choices.text : reading.choices.picture,
    count: Object.keys(changes).length,
    roles: () => Object.entries(changes).map(([unitId, role]) => ({ unitId, role })),
  };
}
