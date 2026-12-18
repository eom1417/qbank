import { z } from 'zod';

/** M45–M46 (DEC-53): a weekly shared review and a monthly independent assessment. */
export const RoundKind = z.enum(['weekly', 'monthly']);
export type RoundKind = z.infer<typeof RoundKind>;

export const CreateRoundRequest = z
  .object({
    name: z.string().trim().min(1).max(80),
    bankIds: z.array(z.uuid()).min(1).max(20),
    weeklySize: z.number().int().min(1).max(100).default(20),
    monthlySize: z.number().int().min(1).max(200).default(50),
    monthlyMinutes: z.number().int().min(1).max(360).default(60),
  })
  .strict();
export type CreateRoundRequest = z.infer<typeof CreateRoundRequest>;

export const StartRoundRequest = z.object({ kind: RoundKind }).strict();

/** A member's session of this period: not started, under way, or done. */
const MySession = z.object({ sessionId: z.uuid(), finished: z.boolean() }).nullable();

export const RoundSummary = z.object({
  id: z.uuid(),
  name: z.string(),
  mine: z.boolean(),
  ownerName: z.string(),
  banks: z.array(z.object({ id: z.uuid(), name: z.string() })),
  weeklySize: z.number().int(),
  monthlySize: z.number().int(),
  monthlyMinutes: z.number().int(),
  week: z.string(),
  month: z.string(),
  weekly: MySession,
  monthly: MySession,
});
export type RoundSummary = z.infer<typeof RoundSummary>;

export const RoundListResponse = z.object({ rounds: z.array(RoundSummary) });
export type RoundListResponse = z.infer<typeof RoundListResponse>;

/**
 * The week's shared review: how the members did on each question, with no names, once the
 * viewer finished their own session and at least two members answered.
 */
export const WeeklyReviewResponse = z.object({
  week: z.string(),
  participants: z.number().int(),
  shown: z.enum(['finish_first', 'too_few', 'shown']),
  questions: z.array(
    z.object({
      questionId: z.uuid(),
      excerpt: z.string(),
      answered: z.number().int(),
      correct: z.number().int(),
      mineCorrect: z.boolean().nullable(),
    }),
  ),
});
export type WeeklyReviewResponse = z.infer<typeof WeeklyReviewResponse>;

/** The member's own monthly scores, never anyone else's. */
export const MonthlyHistoryResponse = z.object({
  month: z.string(),
  months: z.array(
    z.object({
      month: z.string(),
      finished: z.boolean(),
      correct: z.number().int().nullable(),
      total: z.number().int(),
    }),
  ),
});
export type MonthlyHistoryResponse = z.infer<typeof MonthlyHistoryResponse>;
