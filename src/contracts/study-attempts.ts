import { z } from 'zod';

/** The learner's latest attempts at one question, newest first, and how many in all (S-08). */
export const AttemptsResponse = z
  .object({
    total: z.number().int(),
    attempts: z.array(
      z
        .object({
          sessionId: z.uuid(),
          position: z.number().int(),
          at: z.iso.datetime(),
          mode: z.enum(['tutor', 'exam']),
          kind: z.string(),
          bankNames: z.array(z.string()),
          outcome: z.enum(['correct', 'incorrect', 'unanswered']),
        })
        .strict(),
    ),
  })
  .strict();
export type AttemptsResponse = z.infer<typeof AttemptsResponse>;
