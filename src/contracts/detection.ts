import { z } from 'zod';

/** A remaining capture defect, located in the source even when no question owns it. */
export const DetectionIssue = z
  .object({
    check: z.string(),
    question: z.number().int().nullable(),
    pages: z.array(z.number().int().positive()),
    lines: z.array(z.number().int().positive()),
    detail: z.string(),
    /** Nothing was lost (a number the list gave a question that prints none): only said. */
    harmless: z.boolean().optional(),
  })
  .strict();
export type DetectionIssue = z.infer<typeof DetectionIssue>;

/** The AI regions an import used and set aside, kept with the job's facts. */
export const AssistFacts = z.object({
  accepted: z.number().int(),
  rejected: z.array(
    z.object({
      reason: z.string(),
      pages: z.array(z.number().int().positive()),
      lines: z.array(z.number().int().positive()),
    }),
  ),
});
export type AssistFacts = z.infer<typeof AssistFacts>;
