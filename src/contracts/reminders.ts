import { z } from 'zod';

/** M44 (DEC-52): how many questions the account means to answer each week; 0 is no goal. */
export const WeeklyGoalRequest = z
  .object({ questions: z.number().int().min(0).max(2000) })
  .strict();
export type WeeklyGoalRequest = z.infer<typeof WeeklyGoalRequest>;

/** The goal, the answers so far this week, and when the week began (Monday 00:00 UTC). */
export const WeeklyGoalResponse = z.object({
  questions: z.number().int(),
  done: z.number().int(),
  weekStart: z.iso.datetime(),
});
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
