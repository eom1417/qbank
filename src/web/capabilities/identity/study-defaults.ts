import type { MessageKey } from '../../platform/i18n/i18n.js';

/** What «Restore defaults» puts back for study (UI-25): 20 questions, explanation after answering. */
export const STUDY_DEFAULTS = { defaultSessionSize: 20, explanationMode: 'after_answer' } as const;

/** When the source explanation shows, as a choice the learner reads. */
export const explanationOptions = (t: (key: MessageKey) => string) =>
  (['after_answer', 'on_request'] as const).map((value) => ({
    value,
    label: t(`settings.study.explanation.${value}`),
  }));
