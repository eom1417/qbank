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
  topics: ['Cardiology'],
  choose: 1,
  casePositions: [],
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

  it('reads Arabic text right to left', () => {
    const { view } = questionViewOf('s1', item({ stem: 'رجل يعاني من ألم في الصدر' }), urls);
    expect(view.lang).toBe('ar');
  });
});

describe('what the server says around a question', () => {
  it('says how many to choose, as the server counts them', () => {
    expect(questionViewOf('s1', item({ multiSelect: true, choose: 2 }), urls).view.choose).toBe(2);
    expect(questionViewOf('s1', item(), urls).view.choose).toBe(1);
  });

  it('names its topics, and a shared case by its questions, folded after the first', () => {
    const shared = {
      case: { text: 'A man…', pictures: [] },
      casePositions: [2, 3, 4],
      position: 3,
    };
    const { view } = questionViewOf('s1', item(shared), urls);
    expect(view.topics).toEqual(['Cardiology']);
    expect(view.case).toMatchObject({ title: 'Questions 3, 4, 5', continued: true });
    const first = questionViewOf('s1', item({ ...shared, position: 2 }), urls).view;
    expect(first.case).toMatchObject({ continued: false });
    const alone = questionViewOf('s1', item({ ...shared, casePositions: [3] }), urls).view;
    expect(alone.case).toMatchObject({ title: '', continued: false });
  });
});
