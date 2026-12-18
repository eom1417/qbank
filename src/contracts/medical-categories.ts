// M50 (plan §10): the controlled list of main categories under each medical system, with the
// subtopics a category may narrow to. A subtopic keeps one identity under every category that
// lists it (CAH sits under Adrenal Disorders and DSD). The classifier chooses only from this list.
import { MEDICAL_SYSTEMS } from './medical-systems.js';

type System = (typeof MEDICAL_SYSTEMS)[number];

interface Category {
  system: System;
  name: string;
  subtopics?: readonly string[];
}

export const MEDICAL_CATEGORIES: readonly Category[] = [
  { system: 'Cardiology', name: 'Congenital Heart Disease' },
  { system: 'Cardiology', name: 'Arrhythmias' },
  { system: 'Cardiology', name: 'Acquired Heart Disease', subtopics: ['Kawasaki Disease'] },
  { system: 'Endocrinology', name: 'Bone and Mineral' },
  { system: 'Endocrinology', name: 'Diabetes Mellitus', subtopics: ['MODY', 'DKA'] },
  { system: 'Endocrinology', name: 'DSD', subtopics: ['CAH'] },
  { system: 'Endocrinology', name: 'Adrenal Disorders', subtopics: ['CAH'] },
  { system: 'Endocrinology', name: 'Thyroid' },
  { system: 'Endocrinology', name: 'Growth and Puberty' },
  { system: 'Endocrinology', name: 'Obesity' },
  { system: 'Gastroenterology', name: 'Liver and Biliary' },
  { system: 'Gastroenterology', name: 'Intestinal Disorders' },
  { system: 'Hematology', name: 'Anemia' },
  { system: 'Hematology', name: 'Bleeding and Thrombosis' },
  { system: 'Infectious Diseases', name: 'Neonatal Infections' },
  { system: 'Infectious Diseases', name: 'Vaccines' },
  { system: 'Nephrology', name: 'Electrolytes and Acid-Base' },
  { system: 'Nephrology', name: 'Glomerular Disease' },
  { system: 'Neurology', name: 'Seizures' },
  { system: 'Pulmonology', name: 'Asthma' },
];

/** Other names for a listed category or subtopic ("Disorders of Sex Development" is DSD). */
export const CATEGORY_ALIASES: Readonly<Record<string, string>> = {
  'disorders of sex development': 'DSD',
  'disorders of sexual development': 'DSD',
  'congenital adrenal hyperplasia': 'CAH',
  'maturity-onset diabetes of the young': 'MODY',
  'diabetic ketoacidosis': 'DKA',
};

export type TagKind = 'system' | 'category' | 'subtopic';

/** Where a listed name sits: its kind and the names it sits under (a system has none). */
export interface Placement {
  kind: TagKind;
  name: string;
  parents: string[];
}

const lower = (name: string) => name.trim().toLowerCase();

function listed(): Map<string, Placement> {
  const placed = new Map<string, Placement>();
  for (const system of MEDICAL_SYSTEMS)
    placed.set(lower(system), { kind: 'system', name: system, parents: [] });
  for (const { system, name, subtopics = [] } of MEDICAL_CATEGORIES) {
    placed.set(lower(name), { kind: 'category', name, parents: [system] });
    for (const sub of subtopics) {
      const parents = placed.get(lower(sub))?.parents ?? [];
      placed.set(lower(sub), { kind: 'subtopic', name: sub, parents: [...parents, name] });
    }
  }
  return placed;
}

const PLACED = listed();

/** A listed system, category or subtopic by its name or alias in any case; null when not listed. */
export function placementOf(name: string): Placement | null {
  return PLACED.get(lower(CATEGORY_ALIASES[lower(name)] ?? name)) ?? null;
}

/** The list as the classifier reads it: each system with its categories and their subtopics. */
export function categoryListText(): string {
  return MEDICAL_SYSTEMS.map((system) => {
    const categories = MEDICAL_CATEGORIES.filter((c) => c.system === system).map((c) =>
      c.subtopics ? `${c.name} (${c.subtopics.join(', ')})` : c.name,
    );
    return categories.length > 0 ? `${system}: ${categories.join('; ')}` : system;
  }).join('\n');
}
