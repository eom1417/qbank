import { describe, expect, it } from 'vitest';
import { SharePolicy, policyIssues } from '../../../src/contracts/sharing.js';
import {
  policyLines,
  policyOf,
  type LinkDraft,
} from '../../../src/web/capabilities/channels/xr/link-policy.js';
import { NO_ADVANCED } from '../../../src/web/capabilities/channels/xr/link-advanced.js';
import { xrShareEn } from '../../../src/web/platform/i18n/catalog-xr-share-en.js';

// S-20 (DEC-39): the new-link panel's choices become a real policy the server accepts, and the
// policy is read back as plain sentences, never free text.
const NOW = new Date('2026-12-22T10:00:00Z');
const speaker = {
  locale: 'en' as const,
  t: (key: string) => (xrShareEn as Record<string, string>)[key] ?? key,
};
const draft = (over: Partial<LinkDraft> = {}): LinkDraft => ({
  title: 'Mock',
  kind: 'exam',
  bankId: 'b',
  minutes: 10,
  attempts: 1,
  reveal: 'score',
  keepNames: true,
  advanced: NO_ADVANCED,
  ...over,
});

describe('a new link as a policy (S-20)', () => {
  it('makes a valid exam policy: every ready question, time, attempts, a week to close', () => {
    const policy = policyOf(draft({ attempts: 2 }), 6, NOW);
    expect(SharePolicy.safeParse(policy).success).toBe(true);
    expect(policyIssues('exam', policy)).toEqual([]);
    expect(policy.content.size).toBe(6);
    expect(policy.limits).toMatchObject({ attemptsPerPerson: 2, durationSeconds: 600 });
    expect(policy.limits.endsAt).toBe('2026-12-29T10:00:00.000Z');
    expect(policy.records.identify).toBe('named');
  });

  it('keeps practice without a clock, and "nothing until released" until the end', () => {
    const policy = policyOf(
      draft({ kind: 'practice', reveal: 'nothing', keepNames: false }),
      0,
      NOW,
    );
    expect(policyIssues('practice', policy)).toEqual([]);
    expect(policy.content.size).toBe(0);
    expect(policy.limits.durationSeconds).toBeNull();
    expect(policy.reveal).toMatchObject({ when: 'after_end' });
    expect(policy.records.identify).toBe('anonymous');
    expect(policyOf(draft(), 500, NOW).content.size).toBe(200);
  });
});

describe('a policy as sentences (S-20)', () => {
  it('reads the exam policy back in plain words', () => {
    const lines = policyLines('exam', policyOf(draft(), 6, NOW), speaker, NOW);
    expect(lines).toEqual([
      '6 questions, exam rules.',
      '10 minutes in total.',
      '1 attempt per person.',
      'They see their score only.',
      'A name is asked for and kept; no account is needed.',
      'Closes in 7 days.',
    ]);
  });

  it('says practice has no clock, results wait for the end, and a closed link is closed', () => {
    const policy = policyOf(draft({ kind: 'practice', reveal: 'nothing', attempts: 3 }), 1, NOW);
    const later = new Date('2027-01-30T10:00:00Z');
    expect(policyLines('practice', policy, speaker, later)).toEqual([
      '1 question, practice.',
      'No time limit.',
      '3 attempts per person.',
      'They see nothing until you end the link or it closes.',
      'A name is asked for and kept; no account is needed.',
      'Closed.',
    ]);
  });
});
