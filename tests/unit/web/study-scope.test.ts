import { describe, expect, it } from 'vitest';
import { chosenSources } from '../../../src/web/capabilities/study/use-scope-choices.js';
import { editionYearOf } from '../../../src/server/capabilities/sources/domain/edition-year.js';

type Book = Parameters<typeof chosenSources>[0][number];
const book = (id: string, editionYear: number | null) => ({ id, editionYear }) as unknown as Book;
const BOOKS = [book('p21', 2021), book('p22', 2022), book('p23', 2023), book('notes', null)];

describe('books by name and by edition year (M42)', () => {
  it('takes every book of the chosen years, or of no year', () => {
    expect(chosenSources(BOOKS, [], [2021, 2023])).toEqual(['p21', 'p23']);
    expect(chosenSources(BOOKS, [], ['none'])).toEqual(['notes']);
  });

  it('intersects years with the books chosen by name', () => {
    expect(chosenSources(BOOKS, ['p22', 'p23'], [2023])).toEqual(['p23']);
  });

  it('never widens to every book when the years match none chosen', () => {
    expect(chosenSources(BOOKS, ['p22'], [2021])).toBeNull();
    expect(chosenSources(BOOKS, [], [2030])).toBeNull();
  });

  it('leaves the choice by name alone when no year is chosen', () => {
    expect(chosenSources(BOOKS, ['p22'], [])).toEqual(['p22']);
    expect(chosenSources(BOOKS, [], [])).toEqual([]);
  });
});

describe('the edition year a file name proposes (M42)', () => {
  it('reads one year, and none when there are several or none', () => {
    expect(editionYearOf('PREP 2022.pdf')).toBe(2022);
    expect(editionYearOf('PREP 2025 (2).pdf')).toBe(2025);
    expect(editionYearOf('PREP_2021-2023.pdf')).toBeNull();
    expect(editionYearOf('Cardiology -0pkzel4x.pdf')).toBeNull();
    expect(editionYearOf('scan20221.pdf')).toBeNull();
  });
});
