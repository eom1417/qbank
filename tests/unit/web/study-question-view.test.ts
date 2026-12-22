import { describe, expect, it } from 'vitest';
import type { ItemResponse } from '../../../src/contracts/study.js';
import { questionViewOf } from '../../../src/web/capabilities/study/engine/question-view.js';

const PIC = '11111111-1111-4111-8111-111111111111';
const item = (over: Partial<ItemResponse> = {}): ItemResponse => ({
  position: 2,
  total: 10,
  questionId: '22222222-2222-4222-8222-222222222222',
  stem: 'A man has chest pain.\nWhat next?',
  options: [
    { letter: 'A', label: 'A.', text: 'A. Aspirin' },
    { letter: 'B', label: 'B.', text: 'Rest' },
  ],
  multiSelect: false,
  pictureIds: [PIC],
  optionPictureIds: {},
  case: null,
  flagged: false,
  favorite: false,
  solution: null,
  reason: null,
  provenance: { source: 'Book', year: 2024, page: 3, number: 12 },
  saved: [],
  examFlag: false,
  changeable: true,
  eliminated: [],
  ...over,
});
const urls = (id: string) => `/p/${id}`;

describe('a server item in the study workspace', () => {
  it('shows the stored text as plain blocks with its pictures after it', () => {
    const { view } = questionViewOf('s1', item(), urls);
    expect(view.plain).toBe(true);
    expect(view.stem).toEqual([
      { kind: 'p', text: 'A man has chest pain.' },
      { kind: 'p', text: 'What next?' },
      { kind: 'figure', mediaId: PIC },
    ]);
    expect(view.media[PIC]?.src).toBe(`/p/${PIC}`);
    expect(view.source).toBe('Book 2024 · Q 12');
  });

  it('shows an option past its repeated letter', () => {
    const { view } = questionViewOf('s1', item(), urls);
    expect(view.options.map((o) => o.blocks)).toEqual([
      [{ kind: 'p', text: 'Aspirin' }],
      [{ kind: 'p', text: 'Rest' }],
    ]);
  });

  it('reveals nothing before the server sends the solution', () => {
    expect(questionViewOf('s1', item(), urls).reveal).toBeNull();
  });

  it('reveals the answer and the book’s explanation once sent', () => {
    const solution = {
      chosen: ['B'],
      correct: false,
      answers: ['A'],
      explanation: 'Aspirin first.',
      pictureIds: [],
      studyNote: null,
    };
    const { reveal } = questionViewOf('s1', item({ solution }), urls);
    expect(reveal?.correct).toEqual(['A']);
    expect(reveal?.explanation).toEqual([{ kind: 'p', text: 'Aspirin first.' }]);
  });

  it('asks for one or more answers when the number is not told', () => {
    expect(questionViewOf('s1', item({ multiSelect: true }), urls).view.choose).toBe(0);
    expect(questionViewOf('s1', item(), urls).view.choose).toBe(1);
  });

  it('reads Arabic text right to left', () => {
    const { view } = questionViewOf('s1', item({ stem: 'رجل يعاني من ألم في الصدر' }), urls);
    expect(view.lang).toBe('ar');
  });
});
