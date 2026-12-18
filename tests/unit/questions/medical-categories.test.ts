import { describe, expect, it } from 'vitest';
import {
  MEDICAL_CATEGORIES,
  categoryListText,
  placementOf,
} from '../../../src/contracts/medical-categories.js';
import { MEDICAL_SYSTEMS } from '../../../src/contracts/medical-systems.js';
import { listedName } from '../../../src/server/capabilities/sources/domain/triage/extras.js';

// M50 (plan §10): the controlled list of systems, main categories and subtopics.
describe('the controlled category list', () => {
  it('places systems, categories and subtopics, with one identity under several categories', () => {
    expect(placementOf('endocrinology')).toEqual({
      kind: 'system',
      name: 'Endocrinology',
      parents: [],
    });
    expect(placementOf('DSD')).toEqual({
      kind: 'category',
      name: 'DSD',
      parents: ['Endocrinology'],
    });
    expect(placementOf('CAH')?.parents).toEqual(['DSD', 'Adrenal Disorders']);
    expect(placementOf('Heart failure')).toBeNull();
  });

  it('reads an alias as its listed name', () => {
    expect(placementOf('Disorders of Sexual Development')?.name).toBe('DSD');
    expect(placementOf('congenital adrenal hyperplasia')?.kind).toBe('subtopic');
  });

  it('puts every category under a listed system, each name once per system', () => {
    for (const category of MEDICAL_CATEGORIES) expect(MEDICAL_SYSTEMS).toContain(category.system);
    const keys = MEDICAL_CATEGORIES.map((c) => `${c.system}/${c.name}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(categoryListText()).toContain('Endocrinology: Bone and Mineral;');
  });
});

describe('a classifier label', () => {
  it('keeps a listed name or alias and refuses anything else', () => {
    expect(listedName('CARDIOLOGY')).toBe('Cardiology');
    expect(listedName('Disorders of Sex Development')).toBe('DSD');
    expect(listedName('Dyslipidemia')).toBeNull();
    expect(listedName(null)).toBeNull();
  });
});
