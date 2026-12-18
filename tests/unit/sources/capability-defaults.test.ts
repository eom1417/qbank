import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ENHANCEMENTS,
  NO_ENHANCEMENTS,
  importPermits,
} from '../../../src/contracts/ai-capabilities.js';
import { jobPermits } from '../../../src/server/capabilities/sources/use-cases/job-permits.js';

// DEC-54 §9, §15: nothing is preselected; a provider alone enables nothing; finding a missing
// answer and checking a printed one are separate choices; a legacy job reads with no AI.

const job = (mode: string, enhance: object) => ({
  ai_provider_id: 'instance-1',
  ai_enhance: { ...NO_ENHANCEMENTS, ...enhance },
  ai_mode: mode as 'pipeline',
});

describe('what an upload starts with', () => {
  it('chooses no AI capability and maps the book locally', () => {
    expect([...importPermits(DEFAULT_ENHANCEMENTS)]).toEqual([]);
    expect(DEFAULT_ENHANCEMENTS.mapping).toBe('local');
    expect(jobPermits(job('pipeline', DEFAULT_ENHANCEMENTS)).allows.size).toBe(0);
  });
});

describe('finding an answer and verifying one', () => {
  it('are separate capabilities, each from its own choice', () => {
    expect([...importPermits({ ...NO_ENHANCEMENTS, findAnswer: true })]).toEqual(['findAnswer']);
    expect([...importPermits({ ...NO_ENHANCEMENTS, verifyAnswers: true })]).toEqual(['verify']);
  });
});

describe('a legacy job still queued', () => {
  it.each(['verify', 'read'])('in mode %s may ask the AI nothing, whatever it chose', (mode) => {
    const chosen = { verifyAnswers: true, improveCapture: true };
    expect(jobPermits(job(mode, chosen)).allows.size).toBe(0);
    expect(jobPermits(job('pipeline', chosen)).allows.size).toBe(2);
  });
});
