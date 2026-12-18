import { describe, expect, it } from 'vitest';
import {
  canonicalLabel,
  labelName,
} from '../../../../src/server/capabilities/sources/domain/triage/extras.js';

describe('classifier labels as tag names (M41)', () => {
  it('cleans a label and drops its abbreviation in brackets', () => {
    expect(labelName('  Disorders of  sex development (DSD).')).toBe(
      'Disorders of sex development',
    );
    expect(labelName('Diabetes mellitus')).toBe('Diabetes mellitus');
  });

  it('keeps exam, year and source names out of medical labels', () => {
    for (const label of ['exam: PREP', 'PREP 2022', 'Year: 2021', 'source: book', 'x'])
      expect(labelName(label)).toBeNull();
  });

  it('reuses the account tag of the same name, an acronym or the name it abbreviates', () => {
    const tags = ['Cardiology', 'Differences of Sex Development', 'SLE'];
    expect(canonicalLabel('CARDIOLOGY', tags)).toBe('Cardiology');
    expect(canonicalLabel('DSD', tags)).toBe('Differences of Sex Development');
    expect(canonicalLabel('Systemic Lupus Erythematosus', tags)).toBe('SLE');
  });

  it('never matches two full names by their initials, nor an acronym with two meanings', () => {
    const tags = ['Differences of Sex Development', 'Acute Kidney Injury', 'Acute Knee Injury'];
    expect(canonicalLabel('Disorders of Sex Development', tags)).toBe(
      'Disorders of Sex Development',
    );
    expect(canonicalLabel('AKI', tags)).toBe('AKI');
  });
});
