import { arQuestions, enQuestions } from '../count-words.js';
import { change } from './db.js';
import type { Invitation, InviteStatus, LinkStatus, ShareLink } from './data-sharing.js';

type L = (en: string, ar: string) => string;

const code = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const pick = () => chars[Math.floor(Math.random() * chars.length)] ?? 'X';
  return `QB-${Array.from({ length: 4 }, pick).join('')}-${Array.from({ length: 4 }, pick).join('')}`;
};

/** Sends an invitation; the one-time code is returned once and never stored in readable form. */
export function sendInvite(email: string, bankIds: string[], years: number[]): string {
  const invite: Invitation = {
    id: `inv-${Date.now().toString(36)}`,
    email,
    bankIds,
    years,
    status: 'pending',
    sentDaysAgo: 0,
  };
  change((d) => ({ ...d, invites: [invite, ...d.invites] }));
  return code();
}

export const setInviteStatus = (id: string, status: InviteStatus) =>
  change((d) => ({
    ...d,
    invites: d.invites.map((i) =>
      i.id === id ? { ...i, status, sentDaysAgo: status === 'pending' ? 0 : i.sentDaysAgo } : i,
    ),
  }));

export const setLinkStatus = (id: string, status: LinkStatus) =>
  change((d) => ({ ...d, links: d.links.map((x) => (x.id === id ? { ...x, status } : x)) }));

export function createLink(link: Omit<ShareLink, 'id' | 'status' | 'taken'>): string {
  const id = `lnk-${Date.now().toString(36)}`;
  change((d) => ({ ...d, links: [{ ...link, id, status: 'active', taken: 0 }, ...d.links] }));
  return id;
}

export const validEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

/** The link's policy as plain sentences, generated from its settings (never free text). */
export function policyLines(
  link: Omit<ShareLink, 'id' | 'status' | 'taken'>,
  l: L,
  reader: 'owner' | 'receiver' = 'owner',
): string[] {
  const time = link.minutes
    ? l(`${link.minutes} minutes in total.`, `${link.minutes} دقيقة إجمالًا.`)
    : l('No time limit.', 'دون حد زمني.');
  const own = reader === 'owner';
  const reveal: Record<ShareLink['reveal'], string> = {
    score: own
      ? l('They see their score only.', 'يرون درجتهم فقط.')
      : l('You see your score only.', 'ترى درجتك فقط.'),
    answers: own
      ? l('They see their score and the correct answers.', 'يرون درجتهم والإجابات الصحيحة.')
      : l('You see your score and the correct answers.', 'ترى درجتك والإجابات الصحيحة.'),
    nothing: own
      ? l('They see nothing until you release results.', 'لا يرون شيئًا حتى تنشر النتائج.')
      : l('Results appear when the owner releases them.', 'تظهر النتائج عندما ينشرها المالك.'),
  };
  return [
    l(
      `${enQuestions(link.count)}, ${link.kind === 'exam' ? 'exam rules' : 'practice'}.`,
      `${arQuestions(link.count)}، ${link.kind === 'exam' ? 'بقواعد الاختبار' : 'تدريب'}.`,
    ),
    time,
    l(
      `${link.attempts} attempt${link.attempts > 1 ? 's' : ''} per person.`,
      `${link.attempts} محاولة لكل شخص.`,
    ),
    reveal[link.reveal],
    link.askName
      ? l('A name is asked for; no account is needed.', 'يُطلب اسم؛ لا حاجة لحساب.')
      : l('Anonymous; no account is needed.', 'دون اسم؛ لا حاجة لحساب.'),
    l(`Closes in ${link.closesInDays} days.`, `يُغلق بعد ${link.closesInDays} أيام.`),
  ];
}
