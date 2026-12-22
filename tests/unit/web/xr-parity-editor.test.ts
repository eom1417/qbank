import { describe, expect, it } from 'vitest';
import type { QuestionResponse } from '../../../src/contracts/questions.js';
import type { ProviderView } from '../../../src/contracts/providers.js';
import { NO_ENHANCEMENTS } from '../../../src/contracts/ai-capabilities.js';
import { ApiError } from '../../../src/web/platform/api/client.js';
import {
  placeChanges,
  placeOf,
  withChapter,
  withTag,
} from '../../../src/web/capabilities/review/classification-state.js';
import { labelsOf } from '../../../src/web/capabilities/review/note-labels.js';
import { approvalReasons } from '../../../src/web/capabilities/sources/approval.js';
import { enhanceWords } from '../../../src/web/capabilities/sources/enhance-words.js';
import { offeredTiers } from '../../../src/web/capabilities/sources/tiers.js';
import { sourceTypeOf, yearOf } from '../../../src/web/capabilities/sources/xr/import-draft.js';

const question = {
  chapterId: 'c1',
  topicId: null,
  tags: [{ id: 't1', name: 'Renal' }],
  difficulty: { kind: 'inferred', value: 3 },
  examYear: null,
} as unknown as QuestionResponse;

describe('the editor place: chapter, topic, classifications and difficulty (FR-03-003)', () => {
  it('starts from the saved place; an inferred difficulty is not the owner’s', () => {
    expect(placeOf(question)).toEqual({
      chapterId: 'c1',
      topicId: '',
      tagIds: ['t1'],
      difficulty: '',
      examYear: '',
    });
  });

  it('sends nothing while untouched, and only what changed after', () => {
    const place = placeOf(question);
    expect(placeChanges(question, place)).toEqual({});
    expect(placeChanges(question, { ...place, difficulty: '4' })).toEqual({ difficulty: 4 });
    expect(placeChanges(question, withChapter(place, ''))).toEqual({
      chapterId: null,
      topicId: null,
    });
    expect(placeChanges(question, withTag(place, 't1'))).toEqual({ tagIds: [] });
    expect(placeChanges(question, withTag(withTag(place, 't2'), 't2'))).toEqual({});
  });

  it('clears the topic when the chapter changes', () => {
    const place = { ...placeOf(question), topicId: 'x' };
    expect(withChapter(place, 'c2')).toMatchObject({ chapterId: 'c2', topicId: '' });
  });
});

describe('the import draft extras (M42, M6.3, Q14, DEC-18)', () => {
  it('reads an edition year, empty as the server’s own, and refuses the rest', () => {
    expect(yearOf('')).toEqual({ year: null });
    expect(yearOf(' 2021 ')).toEqual({ year: 2021 });
    expect(yearOf('1949')).toBeNull();
    expect(yearOf('2101')).toBeNull();
    expect(yearOf('21')).toBeNull();
    expect(yearOf('twenty')).toBeNull();
  });

  it('sends an answer-key file as one', () => {
    expect(sourceTypeOf('answers')).toBe('answer_key');
  });

  it('offers only the tiers with an approved model the provider has', () => {
    const approved = { kinds: { a: { light: ['m-light'], strong: ['m-strong'] } } };
    const provider = { models: [{ slug: 'm-strong' }] } as unknown as ProviderView;
    expect(offeredTiers(approved, provider)).toEqual(['strong']);
    expect(offeredTiers(approved, undefined)).toEqual([]);
  });

  it('tells an approval request apart from any other refusal', () => {
    const asked = new ApiError('approval_required', { over_cost_limit: 'required' });
    expect(approvalReasons(asked)).toEqual(['over_cost_limit']);
    expect(approvalReasons(new ApiError('not_found'))).toBeNull();
    expect(approvalReasons(new Error('x'))).toBeNull();
  });
});

describe('words for notes and AI improvements', () => {
  it('splits note labels on either comma and drops empty ones', () => {
    expect(labelsOf(' urgent, renal،  ,recheck ')).toEqual(['urgent', 'renal', 'recheck']);
    expect(labelsOf('')).toEqual([]);
  });

  it('says the completed options first, then each improvement switched on', () => {
    const t = (key: string) => key;
    const enhance = { ...NO_ENHANCEMENTS, completeOptions: 5 as const, classify: true };
    expect(enhanceWords(enhance, t)).toEqual(['enhance.completeOptions.to 5', 'enhance.classify']);
  });
});
