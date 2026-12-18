import { describe, expect, it } from 'vitest';
import {
  triagedValues,
  type TriageChange,
} from '../../../src/server/capabilities/questions/domain/triaged.js';

const change: TriageChange = {
  kind: 'mcq',
  stem: 'Which?',
  options: ['A', 'B', 'C', 'D'].map((letter) => ({ letter, label: letter, text: letter })),
  answers: ['B'],
  provenance: 'source',
  evidence: 'pen_mark',
  fileAnswer: null,
  aiNote: 'B fits.',
  settled: true,
  improved: false,
  changes: ['answer_verified'],
  rechecked: {
    reasons: new Set(['too_few_options', 'duplicate_options', 'malformed_options', 'garbled_text']),
    found: [],
  },
};
const before = (reasons: string[]) => ({ reasons: reasons as never[], changes: ['organized'] });

describe('a triaged question (DEC-33)', () => {
  it('drops the doubts a settled answer answers and becomes eligible', () => {
    const values = triagedValues(
      before(['no_answer', 'ai_read', 'media_not_kept', 'ocr_page']),
      change,
    );
    // The solvers never saw the picture that was not kept, so their agreement leaves it (A1).
    expect(values.review_reasons).toEqual(['media_not_kept', 'ocr_page']);
    expect(values.status).toBe('needs_review');
    const whole = triagedValues(before(['no_answer', 'ai_read', 'ocr_page']), change);
    expect([whole.review_reasons, whole.status]).toEqual([['ocr_page'], 'eligible']);
    expect(values.ai_changes).toEqual(['organized', 'answer_verified']);
  });

  it('keeps a real doubt: an unsettled answer waits for a person', () => {
    const open = { ...change, settled: false, provenance: 'conflict' as const };
    const values = triagedValues(before(['ai_suggested']), open);
    expect(values.review_reasons).toEqual(['ai_suggested', 'ai_disagrees']);
    expect(values.status).toBe('needs_review');
  });

  it('lets an open question the improver re-read rest as detected, not in review', () => {
    const essay = {
      ...change,
      kind: 'essay' as const,
      options: [],
      answers: [],
      settled: false,
      improved: true,
      provenance: 'missing' as const,
    };
    const values = triagedValues(before(['essay', 'ai_read', 'ocr_page']), essay);
    expect(values.review_reasons).toEqual(['essay', 'ocr_page']);
    expect(values.status).toBe('detected');
  });

  it('keeps the answer reasons of an unchecked answer, but not a page answer it found', () => {
    const unchecked = { ...change, settled: null, provenance: 'source' as const, changes: [] };
    const values = triagedValues(before(['no_answer', 'ai_disagrees']), unchecked);
    expect(values.review_reasons).toEqual(['ai_disagrees']);
    expect(values.ai_changes).toEqual(['organized']);
  });

  it('turns an improved open question with options into multiple choice', () => {
    const values = triagedValues(before(['essay', 'no_answer']), { ...change, improved: true });
    expect(values).toMatchObject({ kind: 'mcq', status: 'eligible', review_reasons: [] });
  });
});

describe("an AI's own answer (DEC-33, A1)", () => {
  const given = { ...change, provenance: 'ai_suggested' as const, evidence: 'ai_consensus' };

  it('waits for the user however sure the solvers are, also when checked again', () => {
    const first = triagedValues(before(['no_answer']), given);
    expect([first.review_reasons, first.status]).toEqual([['ai_suggested'], 'needs_review']);
    const again = triagedValues({ reasons: first.review_reasons, changes: [] }, given);
    expect([again.review_reasons, again.status]).toEqual([['ai_suggested'], 'needs_review']);
  });

  it('that is not the file’s is held with both answers', () => {
    const corrected = { ...given, evidence: 'ai_corrected', fileAnswer: 'C' };
    const values = triagedValues(before([]), corrected);
    expect(values).toMatchObject({
      answer_letter: 'B',
      file_answer: 'C',
      review_reasons: ['ai_suggested', 'ai_disagrees'],
      status: 'needs_review',
    });
  });

  it('is no second signal for a mark an AI read', () => {
    const read = { ...given, evidence: 'ai_mark' };
    expect(triagedValues(before(['single_signal']), read).review_reasons).toEqual([
      'single_signal',
      'ai_suggested',
    ]);
  });

  it('never settles a file that contradicts itself', () => {
    const conflict = { ...change, provenance: 'conflict' as const };
    const values = triagedValues(before(['key_conflict', 'explanation_conflict']), conflict);
    expect(values.review_reasons).toEqual(['key_conflict', 'explanation_conflict']);
    expect(values.status).toBe('needs_review');
  });
});

describe('a triaged question checked again (M41)', () => {
  it('clears single_signal only when the solvers settled the answer', () => {
    const settled = triagedValues(before(['single_signal']), change);
    expect(settled.review_reasons).toEqual([]);
    expect(settled.status).toBe('eligible');
    const unsettled = triagedValues(before(['single_signal']), {
      ...change,
      settled: false,
      provenance: 'conflict',
    });
    expect(unsettled.review_reasons).toContain('single_signal');
  });

  it('keeps a verified question with broken options in review', () => {
    const broken = {
      ...change,
      rechecked: { ...change.rechecked, found: ['malformed_options' as const] },
    };
    const values = triagedValues(before(['single_signal']), broken);
    expect(values.review_reasons).toEqual(['malformed_options']);
    expect(values.status).toBe('needs_review');
  });

  it('drops a defect the text no longer has, and never the safety reasons', () => {
    const values = triagedValues(
      before(['malformed_options', 'detection_doubt', 'unread_question_text', 'answer_conflict']),
      change,
    );
    expect(values.review_reasons).toEqual([
      'detection_doubt',
      'unread_question_text',
      'answer_conflict',
    ]);
    expect(values.status).toBe('needs_review');
  });
});
