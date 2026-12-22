import type { CaseView } from '../../design-system/components/xr/study/model.js';
import { list, options, p, SIMULATED_SOURCE, table, sim } from './blocks.js';

const CASE_TITLE = 'Case 4 · questions 4–6';

const caseBlocks = [
  p(
    'A 67-year-old woman attends clinic with **three months of progressive breathlessness**. She now becomes breathless after one flight of stairs and sleeps on three pillows. Her ankles swell by the evening. She had an anterior myocardial infarction four years ago, treated with a stent to the left anterior descending artery, and has hypertension.',
  ),
  p(
    'Her current medicines are aspirin 75 mg, atorvastatin 80 mg and amlodipine 10 mg. She does not smoke and drinks no alcohol.',
  ),
  p(
    'Her blood pressure is 138/84 mmHg, pulse 92/min and regular. There are fine bibasal crackles and pitting oedema to the mid-shin. The apex beat is displaced to the sixth intercostal space, anterior axillary line.',
  ),
  table(
    ['Investigation', 'Result', 'Reference'],
    [
      ['NT-proBNP', '3,850 ng/L', '< 125 ng/L'],
      ['Sodium', '136 mmol/L', '135–145 mmol/L'],
      ['Potassium', '4.4 mmol/L', '3.5–5.1 mmol/L'],
      ['eGFR', '58 mL/min/1.73 m²', '> 90'],
      ['HbA1c', '41 mmol/mol', '< 42 mmol/mol'],
      ['LV ejection fraction (echo)', '30%', '55–70%'],
    ],
    'Results from the clinic visit',
  ),
  p(
    'Echocardiography also shows akinesis of the anterior wall and apex, with no significant valve disease.',
  ),
];

const sharedCase = (continued: boolean): CaseView => ({
  title: CASE_TITLE,
  blocks: caseBlocks,
  continued,
});

const caseSource = (n: number) => `${SIMULATED_SOURCE} · Cardiology · Q ${n}`;
const topics = ['Cardiology', 'Heart failure'];

export const caseDiagnosis = sim({
  id: 'sim-case-4a',
  lang: 'en',
  source: caseSource(70),
  topics,
  case: sharedCase(false),
  stem: [p('Which is the most accurate description of her condition?')],
  options: options([
    'Heart failure with preserved ejection fraction secondary to long-standing hypertension',
    'Heart failure with reduced ejection fraction secondary to ischaemic heart disease',
    'Constrictive pericarditis following her previous coronary intervention',
    'Isolated right heart failure secondary to chronic thromboembolic disease',
  ]),
  reveal: {
    correct: ['B'],
    explanation: [
      p(
        'Symptoms and signs of heart failure with an ejection fraction of 30% define **HFrEF**. The regional anterior and apical akinesis matches her previous LAD infarction, so the cause is ischaemic.',
      ),
    ],
  },
});

export const caseFirstLine = sim({
  id: 'sim-case-4b',
  lang: 'en',
  source: caseSource(71),
  topics,
  case: sharedCase(true),
  stem: [
    p(
      'Her amlodipine is stopped. Which combination is the most appropriate to start now, alongside a loop diuretic for congestion?',
    ),
  ],
  options: options([
    'An ACE inhibitor (or sacubitril–valsartan) and a beta-blocker licensed for heart failure, with a mineralocorticoid receptor antagonist and an SGLT2 inhibitor added in close sequence',
    'Digoxin and a long-acting nitrate, reserving renin–angiotensin blockade until the eGFR improves',
    'Verapamil for rate control and spironolactone, avoiding beta-blockers because of the crackles',
    'Ivabradine alone, since her pulse is 92/min and beta-blockers may worsen congestion',
  ]),
  reveal: {
    correct: ['A'],
    explanation: [
      p('Current guidance builds four disease-modifying classes quickly in HFrEF:'),
      list(
        [
          'ACE inhibitor, ARB or ARNI',
          'Evidence-based beta-blocker',
          'Mineralocorticoid receptor antagonist',
          'SGLT2 inhibitor',
        ],
        true,
      ),
      p(
        'An eGFR of 58 is not a reason to withhold them; monitor potassium and creatinine. Non-dihydropyridine calcium-channel blockers such as verapamil are harmful in HFrEF.',
      ),
    ],
  },
});

export const caseFollowUp = sim({
  id: 'sim-case-4c',
  lang: 'en',
  source: caseSource(72),
  topics,
  case: sharedCase(true),
  stem: [
    p(
      'Three months later she is on optimised therapy and in NYHA class II. Her ECG shows sinus rhythm with a QRS duration of 162 ms and left bundle branch block morphology. A repeat echocardiogram shows an ejection fraction of 31%.',
    ),
    p('What is the most appropriate next step?'),
  ],
  options: options([
    'Continue current treatment and repeat the echocardiogram in 12 months',
    'Refer for cardiac resynchronisation therapy with a defibrillator (CRT-D)',
    'Add amiodarone to prevent sudden cardiac death',
    'Refer for heart transplant assessment',
  ]),
  reveal: {
    correct: ['B'],
    explanation: [
      p(
        'Persisting LVEF ≤ 35% despite three months of optimised therapy, sinus rhythm, LBBB and QRS ≥ 150 ms is a strong indication for **cardiac resynchronisation**; with an ischaemic cause, a defibrillator is usually combined (CRT-D).',
      ),
    ],
  },
});
