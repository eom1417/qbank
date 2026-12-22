import { describe, expect, it } from 'vitest';
import {
  collectionFilter,
  NO_FILTER,
  PAGE_SIZE,
  requestOf,
} from '../../../src/web/capabilities/library/xr/browse-model.js';
import { countsOf } from '../../../src/web/capabilities/library/xr/library-data.js';

const BANK = '00000000-0000-4000-8000-000000000001';

describe('question browser request (S-07)', () => {
  it('sends only the filters chosen, with one bounded page', () => {
    const request = requestOf(NO_FILTER, { bankIds: [BANK] }, 2);
    expect(request).toEqual({
      scope: { bankIds: [BANK] },
      status: 'any',
      history: 'any',
      sort: 'book',
      offset: 2 * PAGE_SIZE,
      limit: PAGE_SIZE,
    });
  });

  it('turns marks into the scope and words into the query', () => {
    const filter = { ...NO_FILTER, text: '  murmur ', marks: ['flag', 'fav', 'note'] as const };
    const request = requestOf({ ...filter, marks: [...filter.marks] }, { bankIds: [BANK] }, 0);
    expect(request.scope).toEqual({ bankIds: [BANK], flaggedOnly: true, favoritesOnly: true });
    expect(request.q).toBe('murmur');
    expect(request.noted).toBe(true);
  });

  it('presets a collection link, and nothing for an unknown one', () => {
    expect(collectionFilter('flagged').marks).toEqual(['flag']);
    expect(collectionFilter('notes').marks).toEqual(['note']);
    expect(collectionFilter('unclassified')).toEqual(NO_FILTER);
    expect(collectionFilter('bogus')).toEqual(NO_FILTER);
  });
});

describe('bank counts from its sources (S-05, S-06)', () => {
  it('counts question books apart from answer keys, and ready apart from held', () => {
    const source = (sourceType: string, eligible: number, needsReview: number) =>
      ({
        sourceType,
        questions: { total: eligible + needsReview, eligible, needsReview },
      }) as never;
    expect(
      countsOf([
        source('question_bank', 10, 2),
        source('answer_key', 0, 0),
        source('question_bank', 5, 0),
      ]),
    ).toEqual({
      books: 2,
      ready: 15,
      held: 2,
    });
  });
});
