import { describe, expect, it } from 'vitest';
import { SharePolicy, policyIssues } from '../../../src/contracts/sharing.js';
import {
  advancedIssue,
  NO_ADVANCED,
  type LinkAdvanced,
} from '../../../src/web/capabilities/channels/xr/link-advanced.js';
import {
  policyLines,
  policyOf,
  type LinkDraft,
} from '../../../src/web/capabilities/channels/xr/link-policy.js';
import { xrGaps7En } from '../../../src/web/platform/i18n/catalog-xr-gaps7-en.js';
import { xrShareEn } from '../../../src/web/platform/i18n/catalog-xr-share-en.js';

// A link's advanced rules (DEC-39): pass mark, code, ID, forward only, reservation, schedule and
// retention become the policy the server already checks, and read back as plain sentences.
const NOW = new Date('2026-12-22T10:00:00Z');
const words = { ...xrShareEn, ...xrGaps7En } as Record<string, string>;
const speaker = { locale: 'en' as const, t: (key: string) => words[key] ?? key };
const draft = (advanced: Partial<LinkAdvanced>, kind: LinkDraft['kind'] = 'exam'): LinkDraft => ({
  title: 'Mock',
  kind,
  bankId: 'b',
  minutes: 10,
  attempts: 1,
  reveal: 'score',
  keepNames: true,
  advanced: { ...NO_ADVANCED, ...advanced },
});
const ADVANCED: Partial<LinkAdvanced> = {
  presenter: '  IM Program ',
  access: 'code',
  code: 'ward7',
  askId: true,
  passPercent: 70,
  navigation: 'forward',
  reserve: false,
  startsAt: '2027-01-01T08:00:00.000Z',
  endsAt: '2027-01-03T08:00:00.000Z',
  retentionDays: 30,
};

describe('a link with advanced rules', () => {
  it('leaves the main choices untouched when nothing advanced is chosen', () => {
    const policy = policyOf(draft({}), 5, NOW);
    expect(policy.audience).toEqual({ access: 'open', askId: false });
    expect(policy.content).toMatchObject({ reserve: true, passPercent: null });
    expect(policy.limits).toMatchObject({ startsAt: null, navigation: 'free' });
    expect(policy.records.retentionDays).toBe(365);
    expect(policy.presenter).toBe('');
  });

  it('maps every advanced rule of an exam into a policy the server accepts', () => {
    const policy = policyOf(draft(ADVANCED), 5, NOW);
    expect(SharePolicy.safeParse(policy).success).toBe(true);
    expect(policyIssues('exam', policy)).toEqual([]);
    expect(policy.presenter).toBe('IM Program');
    expect(policy.audience).toEqual({ access: 'code', code: 'ward7', askId: true });
    expect(policy.content).toMatchObject({ reserve: false, passPercent: 70 });
    expect(policy.limits).toMatchObject({
      startsAt: '2027-01-01T08:00:00.000Z',
      endsAt: '2027-01-03T08:00:00.000Z',
      navigation: 'forward',
    });
    expect(policy.records.retentionDays).toBe(30);
  });

  it('closes a week after a later opening when no close is set', () => {
    const policy = policyOf(draft({ startsAt: '2027-01-01T08:00:00.000Z' }), 5, NOW);
    expect(policy.limits.endsAt).toBe('2027-01-08T08:00:00.000Z');
    expect(policyIssues('exam', policy)).toEqual([]);
  });
});

describe('a practice link with advanced rules', () => {
  it('keeps exam-only rules out of practice', () => {
    const policy = policyOf(draft(ADVANCED, 'practice'), 5, NOW);
    expect(policyIssues('practice', policy)).toEqual([]);
    expect(policy.content).toMatchObject({ reserve: false, passPercent: null });
    expect(policy.limits.navigation).toBe('free');
    expect(policy.audience).toMatchObject({ access: 'code', askId: true });
  });

  it('refuses a short or long code and a close before the opening', () => {
    expect(advancedIssue({ ...NO_ADVANCED, access: 'code', code: ' ab ' })).toBe(
      'sharing.form.code.hint',
    );
    expect(advancedIssue({ ...NO_ADVANCED, access: 'code', code: 'x'.repeat(33) })).toBe(
      'sharing.form.code.hint',
    );
    expect(advancedIssue({ ...NO_ADVANCED, code: 'ab' })).toBeNull();
    const late = {
      ...NO_ADVANCED,
      startsAt: '2027-01-01T08:00:00Z',
      endsAt: '2027-01-01T07:00:00Z',
    };
    expect(advancedIssue(late)).toBe('xr.gaps7.link.endsBeforeStart');
    expect(advancedIssue({ ...NO_ADVANCED, ...ADVANCED })).toBeNull();
  });
});

describe('advanced rules as sentences', () => {
  it('reads the advanced rules back as extra sentences, never the code itself', () => {
    const lines = policyLines('exam', policyOf(draft(ADVANCED), 5, NOW), speaker, NOW);
    expect(lines.slice(6)).toEqual([
      'Results are deleted after 30 days.',
      'Pass mark: 70%.',
      'Forward only: no going back to a question.',
      expect.stringMatching(/^Opens Jan 1, 2027/),
      'Shared by IM Program.',
      'Opens only with the access code given with the link.',
      'An ID (student number) is asked for too.',
    ]);
    expect(lines.join(' ')).not.toContain('ward7');
  });
});
