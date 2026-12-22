import type { QuestionView, Reveal } from '../../../design-system/components/xr/study/model.js';
import { readOnlySession } from '../../../design-system/components/xr/study/read-only.js';
import type { StudySession } from '../../../design-system/components/xr/study/session.js';

/**
 * The question the landing shows (S-01): question 1 of QBank's own sample bank
 * (`samples/sample-bank.html`, the book a new owner can import in one click), word for word.
 * Shipped content in the book's language, not account data: nothing is invented.
 */
const SOURCE = 'QBank sample bank';

const question: QuestionView = {
  id: 'sample-1',
  lang: 'en',
  source: `${SOURCE} · Q 1`,
  topics: [],
  stem: [{ kind: 'p', text: 'Which ECG change is the earliest typical sign of hyperkalemia?' }],
  options: [
    { letter: 'A', blocks: [{ kind: 'p', text: 'Peaked T waves' }] },
    { letter: 'B', blocks: [{ kind: 'p', text: 'U waves' }] },
    { letter: 'C', blocks: [{ kind: 'p', text: 'Delta wave' }] },
    { letter: 'D', blocks: [{ kind: 'p', text: 'ST depression' }] },
  ],
  choose: 1,
  media: {},
  plain: true,
};

const reveal: Reveal = {
  correct: ['A'],
  explanation: [
    {
      kind: 'p',
      text: 'Rising potassium first makes T waves tall and narrow; U waves suggest hypokalemia.',
    },
  ],
  sourceName: SOURCE,
  references: [],
};

/** The sample as a finished, read-only question: everything revealed, nothing changeable. */
export const landingSample: StudySession = readOnlySession(question, reveal);
