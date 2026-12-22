import type { MixShares, StudyKind } from '../../../../contracts/study.js';
import type { MessageKey } from '../../../platform/i18n/catalog-en.js';
import type { TimingKind } from '../ExamOptions.js';
import type { useStudySetup } from '../use-study-setup.js';

export type Setup = ReturnType<typeof useStudySetup>;
export type Choices = Setup['choices'];

/** The kinds in the accepted order: all first, Smart Mix last (FR-12-002, FR-14). */
export const KINDS: readonly StudyKind[] = [
  'random',
  'new',
  'wrong',
  'weak',
  'due',
  'flagged',
  'smart_mix',
];

/** The accepted lengths, and the learner's own default when it is another number. */
export const countsWith = (preferred: number) =>
  [...new Set([10, 20, 40, 100, 200, preferred])].sort((a, b) => a - b).map(String);

export const mixTotal = (s: MixShares) => s.new + s.weak + s.due;

export const rulesKey = (mode: 'tutor' | 'exam', timing: TimingKind): MessageKey =>
  mode === 'tutor' ? 'xr.build.rules.tutor' : `xr.build.rules.${timing}`;

export const toggled = <T>(list: readonly T[], value: T) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
