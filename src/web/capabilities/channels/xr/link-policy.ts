import {
  DEFAULT_POLICIES,
  type SharePolicy,
  type ShareView,
} from '../../../../contracts/sharing.js';
import { questionCount, type Speaker } from '../../../platform/i18n/count-words.js';
import { fill } from '../../../platform/i18n/fill.js';
import type { MessageKey } from '../../../platform/i18n/i18n.js';
import type { AnyPolicy } from '../policy-sentences.js';
import { advancedLines, withAdvanced, type LinkAdvanced } from './link-advanced.js';

/** A link for people (DEC-39): an exam or a practice set; agents keep their own screen. */
export type PeopleKind = 'exam' | 'practice';
/** Who reads the rules: the owner, or the person taking it. */
type Reader = 'owner' | 'receiver';
export type LinkReveal = 'score' | 'answers' | 'nothing';

/** What the owner chooses in the new-link panel (S-20); the rest is the kind's default. */
export interface LinkDraft {
  title: string;
  kind: PeopleKind;
  bankId: string;
  /** Exam only: the whole attempt's time; null is no limit. */
  minutes: number | null;
  attempts: number;
  reveal: LinkReveal;
  keepNames: boolean;
  /** The rules folded under "Advanced" (code, ID, pass mark, schedule, retention…). */
  advanced: LinkAdvanced;
}

/** A new link closes a week after it is made, as in the accepted prototype. */
const CLOSES_IN_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;
/** The most questions one attempt may ask (the contract's limit). */
const MAX_SIZE = 200;

const REVEALS: Record<LinkReveal, SharePolicy['reveal']> = {
  score: { level: 'score', when: 'immediately', hours: null },
  answers: { level: 'answers', when: 'immediately', hours: null },
  // "Nothing until released": the owner releases by ending the link, or it closes.
  nothing: { level: 'score', when: 'after_end', hours: null },
};

/**
 * The full policy the server checks again: every ready question of the bank in each attempt
 * (none ready: nothing can be created), closing a week after it opens unless the owner says.
 */
export function policyOf(draft: LinkDraft, ready: number, now: Date): SharePolicy {
  const base = DEFAULT_POLICIES[draft.kind];
  const exam = draft.kind === 'exam';
  const minutes = exam ? draft.minutes : null;
  const opens = draft.advanced.startsAt ? Date.parse(draft.advanced.startsAt) : now.getTime();
  const main: SharePolicy = {
    ...base,
    content: { ...base.content, size: Math.min(ready, MAX_SIZE) },
    limits: {
      ...base.limits,
      endsAt: new Date(opens + CLOSES_IN_DAYS * DAY_MS).toISOString(),
      attemptsPerPerson: draft.attempts,
      durationSeconds: minutes ? minutes * 60 : null,
    },
    reveal: REVEALS[draft.reveal],
    records: { ...base.records, identify: draft.keepNames ? 'named' : 'anonymous' },
  };
  return withAdvanced(main, exam, draft.advanced);
}

function timeLine(kind: ShareView['kind'], limits: SharePolicy['limits'], s: Speaker) {
  const seconds = kind === 'exam' ? limits.durationSeconds : null;
  if (!seconds) return s.t('xr.share.policy.noTime');
  return fill(s.t('xr.share.policy.time'), { n: Math.round(seconds / 60) });
}

function attemptsLine(attempts: number | null, s: Speaker) {
  if (attempts === null) return s.t('xr.share.policy.anyAttempts');
  if (attempts === 1) return s.t('xr.share.policy.attempt');
  return fill(s.t('xr.share.policy.attempts'), { n: attempts });
}

const LEVEL_LINES: Record<SharePolicy['reveal']['level'], MessageKey> = {
  none: 'xr.share.policy.reveal.none',
  score: 'xr.share.policy.reveal.score',
  answers: 'xr.share.policy.reveal.answers',
  explained: 'xr.share.policy.reveal.explained',
};

/** The same results, said to the person who takes it. */
const OWN_LINES: Record<SharePolicy['reveal']['level'], MessageKey> = {
  none: 'xr.take.policy.none',
  score: 'xr.take.policy.score',
  answers: 'xr.take.policy.answers',
  explained: 'xr.take.policy.explained',
};

function revealLine(reveal: SharePolicy['reveal'], s: Speaker, reader: Reader) {
  const own = reader === 'receiver';
  if (reveal.level === 'none' || reveal.when === 'immediately')
    return s.t((own ? OWN_LINES : LEVEL_LINES)[reveal.level]);
  if (reveal.when === 'after_end')
    return s.t(own ? 'xr.take.policy.afterEnd' : 'xr.share.policy.reveal.afterEnd');
  const hours = own ? 'xr.take.policy.afterHours' : 'xr.share.policy.reveal.afterHours';
  return fill(s.t(hours), { n: reveal.hours ?? 0 });
}

const retentionLine = (days: number, s: Speaker) =>
  fill(s.t('xr.gaps7.policy.retention'), { n: days });

function retentionLines(kind: ShareView['kind'], days: number, s: Speaker): string[] {
  return days === DEFAULT_POLICIES[kind].records.retentionDays ? [] : [retentionLine(days, s)];
}

function closesLine(endsAt: string | null, s: Speaker, now: Date) {
  if (endsAt === null) return s.t('xr.share.policy.open');
  const days = Math.ceil((Date.parse(endsAt) - now.getTime()) / DAY_MS);
  if (days <= 0) return s.t('xr.share.policy.closed');
  return fill(s.t('xr.share.policy.closes'), { n: days });
}

/** The link's policy as plain sentences, generated from its settings (never free text). */
export function policyLines(
  kind: ShareView['kind'],
  policy: AnyPolicy,
  s: Speaker,
  now: Date,
  reader: Reader = 'owner',
): string[] {
  const count = questionCount(s, policy.content.size);
  const what = kind === 'exam' ? 'xr.share.policy.exam' : 'xr.share.policy.practice';
  const names = policy.records.identify === 'named';
  return [
    fill(s.t(what), { count }),
    timeLine(kind, policy.limits, s),
    attemptsLine(policy.limits.attemptsPerPerson, s),
    revealLine(policy.reveal, s, reader),
    s.t(names ? 'xr.share.policy.named' : 'xr.share.policy.anonymous'),
    closesLine(policy.limits.endsAt, s, now),
    ...retentionLines(kind, policy.records.retentionDays, s),
    ...advancedLines(policy, s, now),
  ];
}

/** What receivers read before starting: the same sentences, and always how long results stay. */
export function receiverLines(
  kind: ShareView['kind'],
  policy: AnyPolicy,
  s: Speaker,
  now: Date,
): string[] {
  const lines = policyLines(kind, policy, s, now, 'receiver');
  const kept = retentionLine(policy.records.retentionDays, s);
  return lines.includes(kept) ? lines : [...lines, kept];
}
