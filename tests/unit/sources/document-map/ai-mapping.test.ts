import { describe, expect, it } from 'vitest';
import type { SectionPattern } from '../../../../src/contracts/document-map.js';
import {
  localEvidence,
  proposedEvidence,
} from '../../../../src/server/capabilities/sources/domain/document-map/evidence.js';
import { localPages } from '../../../../src/server/capabilities/sources/domain/document-map/local-map.js';
import { mapOf } from '../../../../src/server/capabilities/sources/domain/document-map/sections.js';
import { mapDocument } from '../../../../src/server/capabilities/sources/use-cases/map-document.js';
import { surveyOf, textPage } from '../../../support/document-map-pages.js';
import { lessonWorld, recorded } from '../../../support/lesson-world.js';

// DEC-54 §3.3–3.5: the AI's proposed patterns stand only where the section's own words bear them
// out; the AI mapping lesson is sent nothing until a model is approved for it.

const prepPage = (page: number, first: number) =>
  textPage(page, [
    ...[`Question: ${first}`, 'Which is right?', 'A. One', 'B. Two', 'Correct Answer: A'],
    ...[`Question: ${first + 1}`, 'Which is right?', 'A. One', 'B. Two', 'Correct Answer: B'],
  ]);

const proposal = (over: Partial<SectionPattern>): SectionPattern => ({
  questionStart: 'prefixed',
  questionRef: 'none',
  options: 'latin',
  answer: 'inline',
  explanation: 'none',
  media: 'none',
  ...over,
});

const mapWith = (proposals: Map<number, SectionPattern>, fallback = false) => {
  const own = localPages(surveyOf([prepPage(1, 1), prepPage(2, 3)]));
  const local = fallback ? localEvidence(own.signals) : null;
  const evidence = proposedEvidence(own.signals, proposals, local);
  return mapOf('ai', own.pages, { sampled: [1], contradictions: [], evidence });
};

describe('a pattern the AI proposes', () => {
  it('stands when the section’s own words bear it out', () => {
    const map = mapWith(new Map([[1, proposal({ explanation: 'none' })]]));
    expect(map.sections[0]?.pattern).toMatchObject({ questionStart: 'prefixed' });
  });

  it('is refused when the words contradict it, and the section is left to the rules', () => {
    const map = mapWith(new Map([[1, proposal({ questionStart: 'bare_number' })]]));
    expect(map.sections[0]?.pattern).toBeNull();
    expect(map.unmapped).toContainEqual({ page: 1, reason: 'pattern_unresolved' });
  });

  it('gives way to the local pattern in hybrid when refused', () => {
    const map = mapWith(new Map([[1, proposal({ options: 'lower' })]]), true);
    expect(map.sections[0]?.pattern).toMatchObject({ questionStart: 'prefixed', options: 'latin' });
  });
});

describe('AI-first mapping before a model is approved for it', () => {
  it('sends nothing and gives the local map', async () => {
    const { deps, calls } = lessonWorld({
      'claude-haiku-5-5': [recorded({ kind: 'questions', pattern: proposal({}) })],
    });
    const survey = surveyOf([prepPage(1, 1), prepPage(2, 3)]);
    const run = await mapDocument('unused.pdf', survey, 'ai', { lessons: deps });
    expect(calls).toHaveLength(0);
    expect(run.map.strategy).toBe('local');
    expect(run.map.sections[0]?.pattern).toMatchObject({ questionStart: 'prefixed' });
  });
});
