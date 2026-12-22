import type { HeldReason } from './data-imports.js';

/** What a finished simulated import finds: six invented questions, three needing review. */
export interface SampleQuestion {
  printed: string;
  page: number;
  reasons: HeldReason[];
  stem: string;
  options: string[];
  answer: string | null;
  explanation: string;
}

type Row = [string, number, HeldReason[], string, string[], string | null, string];
const ROWS: Row[] = [
  [
    'Q 1',
    4,
    [],
    'A 24-year-old woman has fever, flank pain and dysuria. Which test should be sent before starting antibiotics?',
    ['Urine culture', 'Serum amylase', 'Chest radiograph', 'Throat swab'],
    'A',
    'A urine culture taken before treatment guides later antibiotic choice.',
  ],
  [
    'Q 2',
    9,
    [],
    'Which finding best distinguishes nephrotic syndrome from heart failure in a patient with oedema?',
    ['Raised jugular venous pressure', 'Heavy proteinuria', 'Ankle swelling', 'Breathlessness'],
    'B',
    'Heavy proteinuria with a low serum albumin defines nephrotic syndrome.',
  ],
  [
    'Q 3',
    15,
    [],
    'A patient taking levothyroxine starts iron tablets. What advice is most appropriate?',
    [
      'Take both together',
      'Stop levothyroxine',
      'Separate the doses by several hours',
      'Double iron',
    ],
    'C',
    'Iron binds levothyroxine in the gut and lowers its absorption.',
  ],
  [
    'Q 4',
    22,
    ['missing-answer'],
    'Which vitamin deficiency causes megaloblastic anaemia with neurological signs?',
    ['Vitamin B12', 'Vitamin C', 'Vitamin D', 'Vitamin K'],
    null,
    '',
  ],
  [
    'Q 5',
    31,
    ['boundary'],
    'What is the most useful first test in suspected iron deficiency?',
    ['Serum ferritin', 'Bone marrow biopsy', 'Serum folate', 'Blood film alone'],
    'A',
    'A low ferritin confirms depleted iron stores.',
  ],
  [
    'Q 6',
    40,
    ['missing-figure'],
    'The rash in the figure follows a dermatome. What is the most likely cause?',
    ['Herpes zoster', 'Contact dermatitis', 'Scabies', 'Psoriasis'],
    'A',
    'A painful dermatomal rash suggests reactivated varicella zoster.',
  ],
];

export const SAMPLE: SampleQuestion[] = ROWS.map(
  ([printed, page, reasons, stem, options, answer, explanation]) => ({
    printed,
    page,
    reasons,
    stem,
    options,
    answer,
    explanation,
  }),
);
