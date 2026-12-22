import { describe, expect, it } from 'vitest';
import { NO_ENHANCEMENTS } from '../../../src/contracts/ai-capabilities.js';
import {
  enhancementsOf,
  isImportable,
  pagesOf,
  sourceTypeOf,
} from '../../../src/web/capabilities/sources/xr/import-draft.js';

describe('the import draft (S-15)', () => {
  it('sends the AI nothing until a capability is chosen, and only what was chosen', () => {
    expect(enhancementsOf([])).toEqual({ ...NO_ENHANCEMENTS, mapping: 'local' });
    expect(enhancementsOf(['missing-answer'])).toEqual({
      ...NO_ENHANCEMENTS,
      mapping: 'local',
      findAnswer: true,
    });
    const both = enhancementsOf(['verify', 'mapping']);
    expect(both).toMatchObject({ verifyAnswers: true, mapping: 'hybrid', classify: false });
  });

  it('reads a page range, or all pages, and refuses anything else', () => {
    expect(pagesOf('')).toEqual({ pageFrom: '', pageTo: '' });
    expect(pagesOf('12–80')).toEqual({ pageFrom: '12', pageTo: '80' });
    expect(pagesOf(' 3 - 4 ')).toEqual({ pageFrom: '3', pageTo: '4' });
    expect(pagesOf('7')).toEqual({ pageFrom: '7', pageTo: '7' });
    expect(pagesOf('80-12')).toBeNull();
    expect(pagesOf('0')).toBeNull();
    expect(pagesOf('twelve')).toBeNull();
  });

  it('accepts PDFs and pictures of pages and maps the source kind', () => {
    expect(isImportable('Book 2024.PDF')).toBe(true);
    expect(isImportable('scan.png')).toBe(true);
    expect(sourceTypeOf('book')).toBe('question_bank');
    expect(sourceTypeOf('exam')).toBe('past_exam');
    expect(sourceTypeOf('notes')).toBe('lecture_notes');
  });
});
