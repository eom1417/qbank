import { describe, expect, it } from 'vitest';
import { NO_ENHANCEMENTS, type Enhancements } from '../../src/contracts/ai-capabilities.js';
import { ownerWithBank } from '../support/client.js';
import { lettered as options, useAiSuite } from '../support/ai-suite.js';

// M41: each improvement on its own. Turned on alone, only its own requests reach the AI and only
// its step runs; every other improvement says "off". Organizing a question whose text needs it
// is the structural recovery every run does (not an improvement), and adds no word.
const { app, seeded, recheckNow, fakeHost, instance } = useAiSuite();

/** The words that mark each improvement's own requests. */
const MARKS: Record<string, RegExp> = {
  verifyAnswers: /^You are a careful examiner|^You are the senior examiner/,
  polishText: /written clearly/,
  completeOptions: /gets new options/,
  explainOptions: /^You write a study note(?![\s\S]*Search the web)/,
  topicReview: /^You write a study note[\s\S]*Search the web/,
  updateNotes: /^For each exam question with its keyed answer/,
  classify: /^Organize each exam question/,
  duplicates: /^Each pair below/,
};
/** Requests an improvement makes for its own safety: new options are checked once (DEC-34). */
const SAFETY: Record<string, string[]> = { completeOptions: ['verifyAnswers'] };
/** The step each improvement reports on the card. */
const STEPS: Record<string, string> = {
  verifyAnswers: 'verify',
  explainOptions: 'explain_options',
  topicReview: 'topic_review',
  updateNotes: 'update_notes',
  classify: 'classify',
  duplicates: 'duplicates',
};
const SEEDS = [
  {
    stem: 'Which drug treats anaphylaxis first in adults?',
    options: options('Adrenaline IM', 'Antihistamine'),
    answers: ['A'],
  },
  {
    stem: 'In adults, which drug is first for anaphylaxis treatment?',
    options: options('Antihistamine', 'Adrenaline IM', 'Steroid'),
    answers: ['B'],
  },
  { stem: 'Recall: the next step?', options: options('Skeletal survey'), answers: ['A'] },
];

async function runAlone(choice: Partial<Enhancements>) {
  const { owner, bankId } = await ownerWithBank(app());
  const { sourceId } = await seeded(owner, bankId, SEEDS);
  const before = fakeHost().asks.length;
  const { job } = await recheckNow(owner, sourceId, {
    aiProviderId: instance,
    enhance: { ...NO_ENHANCEMENTS, ...choice },
  });
  const prompts = fakeHost()
    .asks.slice(before)
    .map((ask) => ask.body.prompt ?? '');
  return { job, prompts };
}

describe('each improvement on its own (M41)', () => {
  const ALONE: [string, Partial<Enhancements>][] = [
    ['verifyAnswers', { verifyAnswers: true }],
    ['polishText', { polishText: true }],
    ['completeOptions', { completeOptions: 4 }],
    ['explainOptions', { explainOptions: true }],
    ['updateNotes', { updateNotes: true }],
    ['classify', { classify: true }],
    ['duplicates', { duplicates: true }],
  ];
  it.each(ALONE)('%s asks only its own requests, and the others say off', async (name, choice) => {
    const { job, prompts } = await runAlone(choice);
    expect(prompts.some((prompt) => MARKS[name]?.test(prompt))).toBe(true);
    for (const [other, mark] of Object.entries(MARKS))
      if (other !== name && !SAFETY[name]?.includes(other))
        expect(
          prompts.filter((prompt) => mark.test(prompt)),
          other,
        ).toEqual([]);
    const steps = job.steps as { step: string; status: string; note: string | null }[];
    for (const [other, step] of Object.entries(STEPS)) {
      const report = steps.find((s) => s.step === step);
      if (other === name) expect(report?.note).not.toBe('off');
      else expect(report, other).toMatchObject({ status: 'skipped', note: 'off' });
    }
  });
});
