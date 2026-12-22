import type { SimQuestion } from './blocks.js';
import { kawasakiAr, metforminAr, mixedAnticoag } from './fixtures-arabic.js';
import { anionGap, rhythmStrips, stemiRightVentricle } from './fixtures-cardio.js';
import { caseDiagnosis, caseFirstLine, caseFollowUp } from './fixtures-case.js';
import {
  ketoacidosis,
  hyponatraemia,
  noSourceExplanation,
  pneumothorax,
  strokeWindow,
} from './fixtures-medicine.js';

/** The authored synthetic set, in session order (the shared case stays together). */
export const AUTHORED: readonly SimQuestion[] = [
  stemiRightVentricle,
  rhythmStrips,
  anionGap,
  caseDiagnosis,
  caseFirstLine,
  caseFollowUp,
  ketoacidosis,
  hyponatraemia,
  pneumothorax,
  kawasakiAr,
  metforminAr,
  mixedAnticoag,
  noSourceExplanation,
  strokeWindow,
];
