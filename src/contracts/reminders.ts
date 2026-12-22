import { z } from 'zod';

const isTimeZone = (zone: string) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
};

/** An IANA time zone this runtime knows, e.g. "Asia/Riyadh". */
export const TimeZone = z.string().min(1).max(64).refine(isTimeZone, 'invalid_value');

/** A local time of day, "HH:MM" (24 h). */
const LocalTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

/** M51 (§26): what the goal counts and when to remind, in the learner's own time zone. */
const GoalSchedule = z.object({
  /** The banks the goal counts; none chosen is every bank of the account. */
  bankIds: z.array(z.uuid()).max(100),
  /** ISO weekdays, 1 Monday … 7 Sunday; none chosen is any day. */
  days: z.array(z.number().int().min(1).max(7)).max(7),
  /** One or two reminder times; none keeps the one weekly reminder (Thursday afternoon, UTC). */
  times: z.array(LocalTime).max(2),
  timeZone: TimeZone,
});
export type GoalSchedule = z.infer<typeof GoalSchedule>;

/** M44 (DEC-52): how many questions the account means to answer each week; 0 is no goal. */
export const WeeklyGoalRequest = z
  .object({ questions: z.number().int().min(0).max(2000) })
  .extend(GoalSchedule.partial().shape)
  .strict();
export type WeeklyGoalRequest = z.infer<typeof WeeklyGoalRequest>;

/** The goal, the answers so far this week, and when the week began (Monday 00:00 UTC). */
export const WeeklyGoalResponse = z
  .object({
    questions: z.number().int(),
    done: z.number().int(),
    weekStart: z.iso.datetime(),
  })
  .extend(GoalSchedule.shape);
export type WeeklyGoalResponse = z.infer<typeof WeeklyGoalResponse>;

/** The server's public Web Push key; null when this server cannot send reminders. */
export const PushKeyResponse = z.object({ publicKey: z.string().nullable() });
export type PushKeyResponse = z.infer<typeof PushKeyResponse>;

/** A browser's push subscription, as `PushSubscription.toJSON()` gives it. */
export const PushSubscriptionRequest = z.object({
  endpoint: z.url({ protocol: /^https$/ }).max(2000),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});
export type PushSubscriptionRequest = z.infer<typeof PushSubscriptionRequest>;

export const UnsubscribeRequest = z.object({ endpoint: z.string().max(2000) }).strict();
