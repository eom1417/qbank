import { describe, expect, it } from 'vitest';
import { missingPicture } from '../../../src/server/capabilities/sources/domain/pipeline/missing-picture.js';
import { pipelineReasons } from '../../../src/server/capabilities/sources/domain/pipeline/statuses.js';
import type { PipelinePicture } from '../../../src/server/capabilities/sources/domain/pipeline/question.js';
import { pipelineQuestion } from '../../support/lesson-world.js';

const picture = (placement: PipelinePicture['placement']): PipelinePicture => ({
  unitId: 'u1',
  spot: { page: 1, box: { x0: 0, y0: 0, x1: 9, y1: 9 } },
  placement,
  optionLetter: null,
  imageClass: 'figure',
});
const asks = (stem: string, pictures: PipelinePicture[] = []) =>
  pipelineQuestion('ABCD', { stem, pictures });

describe('a question that points at a picture it does not have (A1)', () => {
  it.each([
    'His ECG is shown. What is the diagnosis?',
    'The ultrasound is shown in the Figure. What is the next step?',
    'What is the lesion in this image?',
    'Based on the following chest X-ray, what is the diagnosis?',
    'ما التشخيص حسب الصورة التالية؟',
    'Magnetic resonance imaging of the brain (Figure) reveals a sellar mass.',
    'A DXA scan is performed to monitor bone health ( Figure 2).',
    'Her rash (see Figures 1 and 2) has spread.',
    // PREP 2022 pp. 167 and 173: a numbered figure the file does not hold (DEC-54 §7).
    'Her growth chart is shown in Figure 1. Laboratory test results are shown:',
    'The concern resolved by 18 months of age (Figure 1, Figure 2). Her mother reports odor.',
    'An imaging study (Figure 2) is ordered.',
  ])('is held: %s', (stem) => {
    expect(pipelineReasons(asks(stem))).toContain('media_not_kept');
  });

  it.each([
    'An X-ray shows a pleural effusion. What is the next step?',
    'Which of the following ECG changes is typical of hyperkalemia?',
    'The following MRI findings suggest which disease?',
    'Which finding is seen on ultrasound?',
    'The laboratory results are shown below. What is the diagnosis?',
    'Growth hormone (figure skating) and calcium (table salt) are discussed.',
    'She will figure 1 way out of it.',
    'Figure out which value is low: sodium 131 mEq/L.',
  ])('is not one that only names an examination: %s', (stem) => {
    expect(missingPicture(asks(stem))).toBe(false);
  });

  it('has it when a picture was found for the question or its case, not for its explanation', () => {
    const stem = 'What is the lesion in this image?';
    expect(missingPicture(asks(stem, [picture('question')]))).toBe(false);
    expect(missingPicture(asks(stem, [picture('case')]))).toBe(false);
    expect(missingPicture(asks(stem, [picture('explanation')]))).toBe(true);
  });

  it('is found by its shared case too', () => {
    const question = pipelineQuestion('AB', { caseText: 'A child whose ECG is shown below.' });
    expect(missingPicture(question)).toBe(true);
  });
});
