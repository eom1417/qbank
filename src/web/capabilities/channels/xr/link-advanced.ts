import type { SharePolicy } from '../../../../contracts/sharing.js';
import { datesIn } from '../../../platform/i18n/dates.js';
import type { Speaker } from '../../../platform/i18n/count-words.js';
import { fill } from '../../../platform/i18n/fill.js';
import type { MessageKey } from '../../../platform/i18n/i18n.js';
import type { AnyPolicy } from '../policy-sentences.js';

/**
 * A link's advanced rules (DEC-39): what the server already supports beyond the panel's main
 * choices. Every default leaves the policy exactly as the main choices made it.
 */
export interface LinkAdvanced {
  presenter: string;
  access: 'open' | 'code';
  code: string;
  askId: boolean;
  /** Exam only: the pass mark in percent; null is no pass/fail. */
  passPercent: number | null;
  /** Exam only. */
  navigation: 'free' | 'forward';
  /** Exam only: its questions stay out of agent shares while the exam lasts. */
  reserve: boolean;
  /** Null: open from the moment it is made. */
  startsAt: string | null;
  /** Null: a week after it opens. */
  endsAt: string | null;
  /** Null: the kind's own default. */
  retentionDays: number | null;
}

export const NO_ADVANCED: LinkAdvanced = {
  presenter: '',
  access: 'open',
  code: '',
  askId: false,
  passPercent: null,
  navigation: 'free',
  reserve: true,
  startsAt: null,
  endsAt: null,
  retentionDays: null,
};

const CODE_MIN = 4;
const CODE_MAX = 32;

function audienceOf(a: LinkAdvanced): SharePolicy['audience'] {
  if (a.access === 'code') return { access: 'code', code: a.code.trim(), askId: a.askId };
  return { access: 'open', askId: a.askId };
}

/** The policy the main choices made, with the advanced rules applied on top. */
export function withAdvanced(policy: SharePolicy, exam: boolean, a: LinkAdvanced): SharePolicy {
  return {
    ...policy,
    presenter: a.presenter.trim(),
    content: {
      ...policy.content,
      reserve: exam && a.reserve,
      passPercent: exam ? a.passPercent : null,
    },
    audience: audienceOf(a),
    limits: {
      ...policy.limits,
      startsAt: a.startsAt,
      endsAt: a.endsAt ?? policy.limits.endsAt,
      navigation: exam ? a.navigation : 'free',
    },
    records: { ...policy.records, retentionDays: a.retentionDays ?? policy.records.retentionDays },
  };
}

/** A code that is asked for must be 4 to 32 characters; null when fine or not asked. */
export function codeIssue(a: LinkAdvanced): MessageKey | null {
  if (a.access !== 'code') return null;
  const length = a.code.trim().length;
  return length < CODE_MIN || length > CODE_MAX ? 'sharing.form.code.hint' : null;
}

/** A close the owner set must come after the opening they set. */
export function scheduleIssue({ startsAt, endsAt }: LinkAdvanced): MessageKey | null {
  if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt))
    return 'xr.gaps7.link.endsBeforeStart';
  return null;
}

/** What stops the link being made, in words for the owner; null when nothing does. */
export const advancedIssue = (a: LinkAdvanced): MessageKey | null =>
  codeIssue(a) ?? scheduleIssue(a);

function whoLines(policy: AnyPolicy, s: Speaker): string[] {
  const lines: string[] = [];
  if (policy.presenter)
    lines.push(fill(s.t('xr.gaps7.policy.presenter'), { name: policy.presenter }));
  if (policy.audience.access === 'code') lines.push(s.t('xr.gaps7.policy.code'));
  if (policy.audience.access !== 'key' && policy.audience.askId)
    lines.push(s.t('xr.gaps7.policy.askId'));
  return lines;
}

function ruleLines(policy: AnyPolicy, s: Speaker, now: Date): string[] {
  const lines: string[] = [];
  const { passPercent } = policy.content;
  const { startsAt, navigation } = policy.limits;
  if (passPercent !== null) lines.push(fill(s.t('xr.gaps7.policy.pass'), { n: passPercent }));
  if (navigation === 'forward') lines.push(s.t('xr.gaps7.policy.forward'));
  if (startsAt && Date.parse(startsAt) > now.getTime()) {
    const date = datesIn(s.locale).moment(startsAt);
    lines.push(fill(s.t('xr.gaps7.policy.opens'), { date }));
  }
  return lines;
}

/** The advanced rules as extra plain sentences; a rule left at its default says nothing. */
export const advancedLines = (policy: AnyPolicy, s: Speaker, now: Date): string[] => [
  ...ruleLines(policy, s, now),
  ...whoLines(policy, s),
];
