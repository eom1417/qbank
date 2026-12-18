import { describe, expect, it } from 'vitest';
import { DocumentMap } from '../../../../src/contracts/document-map.js';
import { localEvidence } from '../../../../src/server/capabilities/sources/domain/document-map/evidence.js';
import {
  guideOf,
  readsPictures,
} from '../../../../src/server/capabilities/sources/domain/document-map/guide.js';
import {
  kindOfSignals,
  localPages,
  type Survey,
} from '../../../../src/server/capabilities/sources/domain/document-map/local-map.js';
import { mapOf } from '../../../../src/server/capabilities/sources/domain/document-map/sections.js';
import { pageSignals } from '../../../../src/server/capabilities/sources/domain/document-map/survey-signals.js';
import { surveyOf, textPage } from '../../../support/document-map-pages.js';

// DEC-54 §3: the map from the survey's own words. A section's pattern stands on clear evidence
// only; what the map cannot settle is said (pattern_unresolved), never guessed.

const prepQuestion = (n: number, answer = 'C') => [
  `Question: ${n}`,
  'Which finding best explains the result here?',
  'A. First choice',
  'B. Second choice',
  'C. Third choice',
  'D. Fourth choice',
  `Correct Answer: ${answer}`,
  'The child has low bone density and the history explains it well.',
  '1. Vitamin D deficiency is common in such children.',
];

const localMap = (survey: Survey) => {
  const own = localPages(survey);
  const evidence = localEvidence(own.signals);
  return mapOf('local', own.pages, { sampled: [], contradictions: [], evidence });
};

describe('a page’s signals and kind from its own words', () => {
  it('reads labels, options, the printed answer and the words after it', () => {
    const signals = pageSignals(textPage(3, [...prepQuestion(1), ...prepQuestion(2)]));
    expect(signals.prefixed).toEqual([1, 2]);
    expect(signals.options.latin).toBe(8);
    expect(signals.answers).toBe(2);
    expect(signals.afterAnswer).toBeGreaterThan(0);
    expect(kindOfSignals(signals, 0)).toBe('questions');
  });

  it('says a page of prose is notes, an empty page blank, a key page an answer key', () => {
    const prose = pageSignals(textPage(1, ['Endocrinology review', 'Read each case closely.']));
    expect(kindOfSignals(prose, 0)).toBe('notes');
    expect(kindOfSignals(pageSignals(textPage(2, [])), 0)).toBe('blank');
    expect(kindOfSignals(pageSignals(textPage(2, [])), 1)).toBe('unknown');
    const key = pageSignals(textPage(9, ['Answer Key', '1. B', '2. C', '3. A', '4. D']));
    expect(kindOfSignals(key, 0)).toBe('answer_key');
  });

  it('takes "Question: N" after the options and before the answer as a reference', () => {
    const lines = [
      'Which finding best explains the result here?',
      'A. First choice',
      'B. Second choice',
      'Question: 4',
      'Correct Answer: B',
    ];
    const signals = pageSignals(textPage(1, lines));
    expect(signals.refs).toBe(1);
    expect(signals.prefixed).toEqual([]);
  });
});

describe('the map’s chapters', () => {
  const book = surveyOf([
    textPage(1, ['Endocrinology review', 'Read each case closely.']),
    textPage(2, [...prepQuestion(1), ...prepQuestion(2)]),
    textPage(3, [...prepQuestion(3), ...prepQuestion(4)]),
    textPage(4, [...prepQuestion(1, 'A'), ...prepQuestion(2, 'D')]),
  ]);

  it('restarts a chapter where the numbering starts again, each with its settled pattern', () => {
    const map = localMap(book);
    const questions = map.sections.filter((section) => section.kind === 'questions');
    expect(questions.map((s) => [s.from, s.to, s.chapter, s.restarts])).toEqual([
      [2, 3, 1, false],
      [4, 4, 2, true],
    ]);
    expect(questions[0]?.numbers).toEqual({ first: 1, last: 4 });
    expect(questions[0]?.pattern).toEqual({
      questionStart: 'prefixed',
      questionRef: 'none',
      options: 'latin',
      answer: 'inline',
      explanation: 'after_answer',
      media: 'none',
    });
    expect(map.unmapped).toEqual([]);
    expect(DocumentMap.safeParse(map).success).toBe(true);
  });
});

describe('the map’s patterns', () => {
  it('leaves a section the evidence does not settle to the generic rules, and says so', () => {
    const vague = surveyOf([textPage(1, ['Which is right?', 'A. One', 'Some prose here.'])]);
    const map = localMap(vague);
    expect(map.sections[0]?.pattern).toBeNull();
    expect(map.unmapped).toEqual([{ page: 1, reason: 'pattern_unresolved' }]);
  });

  it('reads a book that prints no labels by its references after the options', () => {
    const unnumbered = (n: number) => [
      'Which finding best explains the result here?',
      'A. First choice',
      'B. Second choice',
      `Question: ${n}`,
      'Correct Answer: A',
    ];
    const map = localMap(surveyOf([textPage(1, [...unnumbered(1), ...unnumbered(2)])]));
    expect(map.sections[0]?.pattern).toMatchObject({
      questionStart: 'unnumbered',
      questionRef: 'after_options',
      answer: 'inline',
    });
  });

  it('ties an answer key to the chapter before it unless its numbers start again inside it', () => {
    const bare = (n: number) => [`${n}. Which is right?`, 'A. One', 'B. Two', 'C. Three'];
    const pages = [
      textPage(1, [...bare(1), ...bare(2), ...bare(3)]),
      textPage(2, ['Answer Key', '1. B', '2. C', '3. A']),
    ];
    const map = localMap(surveyOf(pages));
    expect(map.sections.map((s) => [s.kind, s.chapter, s.answersFor])).toEqual([
      ['questions', 1, null],
      ['answer_key', 1, 1],
    ]);
    expect(map.sections[0]?.pattern).toMatchObject({
      questionStart: 'bare_number',
      answer: 'key_table',
    });
    const twice = [...pages, textPage(3, ['1. A', '2. B', '3. C'])];
    const restarted = localMap(surveyOf(twice)).sections.at(-1);
    expect(restarted).toMatchObject({ kind: 'answer_key', answersFor: null });
  });
});

describe('a scanned page the map did not read', () => {
  it('is lent the kind of the nearest page of its run that it read, and says so', () => {
    const survey: Survey = {
      pages: [
        textPage(1, [...prepQuestion(1), ...prepQuestion(2)]),
        { page: 2, width: 612, height: 792, words: [] },
        { page: 3, width: 612, height: 792, words: [] },
      ],
      pictures: new Map([[2, [{ x0: 0, y0: 0, x1: 612, y1: 792 }]]]),
      scanned: new Set([2, 3]),
      sampled: new Set([2]),
    };
    survey.pages[1] = textPage(2, [...prepQuestion(3), ...prepQuestion(4)]);
    const { pages } = localPages(survey);
    expect(pages[1]).toMatchObject({ kind: 'questions', reading: 'ocr', evidence: 'read' });
    expect(pages[2]).toMatchObject({ kind: 'questions', evidence: 'lent' });
  });
});

describe('the guide the map gives the reading and the detection', () => {
  it('keeps pictures as pictures only on text pages of a settled, gapless section', () => {
    const map = localMap(
      surveyOf([
        textPage(1, [...prepQuestion(1), ...prepQuestion(2)]),
        textPage(2, [...prepQuestion(3), ...prepQuestion(4)]),
      ]),
    );
    const guide = guideOf(map);
    expect(guide(1)).toMatchObject({ kind: 'questions', chapter: 1, complete: true });
    expect(readsPictures(guide)(1)).toBe(false);
    expect(readsPictures(guide)(99)).toBe(true);
    expect(readsPictures(guideOf(null))(1)).toBe(true);
  });

  it('reads the pictures of a mixed page: words in a picture may be the book’s own text', () => {
    const survey = surveyOf([
      textPage(1, [...prepQuestion(1), ...prepQuestion(2)]),
      textPage(2, [...prepQuestion(3), ...prepQuestion(4)]),
    ]);
    const picture = { x0: 40, y0: 400, x1: 572, y1: 700 };
    const map = localMap({ ...survey, pictures: new Map([[2, [picture]]]) });
    const guide = guideOf(map);
    expect(guide(2)).toMatchObject({ complete: true, reading: 'mixed' });
    expect(readsPictures(guide)(2)).toBe(true);
    expect(readsPictures(guide)(1)).toBe(false);
  });

  it('reads the pictures of a section whose numbers skip (a question may hide in one)', () => {
    const map = localMap(
      surveyOf([
        textPage(1, [...prepQuestion(1), ...prepQuestion(2)]),
        textPage(2, [...prepQuestion(4), ...prepQuestion(5)]),
      ]),
    );
    expect(guideOf(map)(2)?.complete).toBe(false);
    expect(readsPictures(guideOf(map))(2)).toBe(true);
  });
});
