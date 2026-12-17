import { describe, expect, it } from 'vitest';
import {
  acceptedImprovement,
  improveText,
} from '../../../../src/server/capabilities/sources/domain/triage/improve.js';

// M41: a multiple-choice question whose options were read into the book's explanation gets
// them back from it, as printed options; a sentence of the explanation is never an option.
const stem = 'Which of the following is the first step in this child with stridor?';
const explanation =
  'A. Lateral neck X-ray B. Direct laryngoscopy C. Reassurance. Explanation: laryngoscopy confirms the diagnosis in most children.';
const lost = {
  question: { id: 'q1', stem, options: [] },
  right: null,
  mayAdd: false,
  explanation,
};
const withoutExplanation = { question: lost.question, right: null, mayAdd: false };
const found = (text: string) => ({ from: 'text', printed: text, text });
const replyWith = (...texts: string[]) => ({
  id: 'q1',
  organizedStem: stem,
  stem,
  options: texts.map(found),
  printedRight: null,
});
const RULES = { organize: true, polish: 'off' as const, most: 0 };

describe('options recovered from the book explanation (M41)', () => {
  it('shows the explanation only to the organizer of such a question', () => {
    expect(improveText([lost])).toContain('book explanation: A. Lateral neck X-ray');
    expect(improveText([withoutExplanation])).not.toContain('book explanation');
  });

  it('takes back options printed with their labels in the explanation', () => {
    const reply = replyWith('Lateral neck X-ray', 'Direct laryngoscopy', 'Reassurance');
    const accepted = acceptedImprovement(lost, reply, RULES);
    expect(accepted?.options.map((option) => option.text)).toEqual([
      'Lateral neck X-ray',
      'Direct laryngoscopy',
      'Reassurance',
    ]);
  });

  it('refuses a sentence of the explanation as an option, and any word of its own', () => {
    const sentence = replyWith('Lateral neck X-ray', 'laryngoscopy confirms the diagnosis');
    expect(acceptedImprovement(lost, sentence, RULES)).toBeNull();
    const invented = replyWith('Lateral neck X-ray', 'Intubate at once');
    expect(acceptedImprovement(lost, invented, RULES)).toBeNull();
  });

  it('without an explanation, finds no option the question does not print', () => {
    const reply = replyWith('Lateral neck X-ray', 'Direct laryngoscopy');
    expect(acceptedImprovement(withoutExplanation, reply, RULES)).toBeNull();
  });
});
