import { fig, media, options, p, SIMULATED_SOURCE, table, sim } from './blocks.js';

export const ketoacidosis = sim({
  id: 'sim-endo-14',
  lang: 'en',
  source: `${SIMULATED_SOURCE} · Endocrinology · Q 14`,
  topics: ['Endocrinology', 'Diabetes emergencies'],
  stem: [
    p(
      'A 19-year-old woman with type 1 diabetes presents with 24 hours of vomiting and abdominal pain. She stopped her insulin because she was not eating. She is drowsy but rousable, with deep sighing respirations.',
    ),
    table(
      ['Measure', 'Result'],
      [
        ['Capillary glucose', '27.4 mmol/L'],
        ['Blood ketones', '5.8 mmol/L'],
        ['Venous pH', '7.08'],
        ['Bicarbonate', '7 mmol/L'],
        ['Potassium', '5.9 mmol/L'],
        ['Sodium', '131 mmol/L'],
      ],
      'Venous gas and bedside tests',
    ),
    p(
      'She has received one litre of 0.9% sodium chloride over the first hour. Which is the most appropriate next step in her management?',
    ),
  ],
  options: options([
    'Start a fixed-rate intravenous insulin infusion at 0.1 units/kg/hour, continue her usual long-acting insulin, and add potassium to the next litre of fluid if potassium falls below 5.5 mmol/L',
    'Give intravenous sodium bicarbonate 8.4% to correct the pH before starting insulin, because insulin is ineffective below pH 7.1',
    'Start a variable-rate insulin infusion adjusted to hourly capillary glucose, and withhold her long-acting insulin until she is eating',
    'Withhold insulin until the potassium is below 5.0 mmol/L, because insulin given now will cause dangerous hypokalaemia later',
  ]),
  reveal: {
    correct: ['A'],
    explanation: [
      p(
        'Adult DKA protocols use a **fixed-rate** insulin infusion by weight, continue basal insulin to prevent rebound ketosis, and add potassium once it is below the upper threshold (typically 5.5 mmol/L) because insulin drives potassium into cells.',
      ),
      p(
        'Bicarbonate is not routine. Variable-rate regimens target glucose rather than ketones. Insulin is not delayed for a potassium of 5.9 mmol/L.',
      ),
    ],
  },
});

export const hyponatraemia = sim({
  id: 'sim-endo-31',
  lang: 'en',
  source: `${SIMULATED_SOURCE} · Endocrinology · Q 31`,
  topics: ['Endocrinology', 'Sodium disorders'],
  stem: [
    p(
      'A 72-year-old man with a 50-pack-year smoking history has three weeks of fatigue and mild confusion. He is clinically euvolaemic. He takes no diuretics. Thyroid function and a morning cortisol are normal.',
    ),
    table(
      ['Measure', 'Result', 'Reference'],
      [
        ['Serum sodium', '121 mmol/L', '135–145'],
        ['Serum osmolality', '252 mOsm/kg', '275–295'],
        ['Urine osmolality', '480 mOsm/kg', '—'],
        ['Urine sodium', '58 mmol/L', '—'],
      ],
    ),
    p('What is the most likely cause, and what is the first-line treatment?'),
  ],
  options: options([
    'Primary polydipsia; restrict fluid to 1 L/day',
    'Syndrome of inappropriate antidiuretic hormone secretion, possibly paraneoplastic; restrict fluid and look for a lung malignancy',
    'Hypovolaemic hyponatraemia from salt loss; give 0.9% sodium chloride',
    'Cerebral salt wasting; give hypertonic saline as a bolus',
  ]),
  reveal: {
    correct: ['B'],
    explanation: [
      p(
        'Hypotonic hyponatraemia with inappropriately concentrated urine (> 100 mOsm/kg), urine sodium above 30 mmol/L, euvolaemia and normal thyroid and adrenal function fits **SIADH**. In a heavy smoker, small cell lung cancer must be excluded. Fluid restriction is first line for a mildly symptomatic patient.',
      ),
    ],
  },
});

const film = media(
  'cxr-pneumo',
  'cxr-pneumothorax.svg',
  'Simulated chest film: a thin pleural line in the right upper zone with no lung markings beyond it.',
  'Chest film, PA view (simulated figure).',
);

export const pneumothorax = sim({
  id: 'sim-resp-08',
  lang: 'en',
  source: `${SIMULATED_SOURCE} · Respiratory · Q 8`,
  topics: ['Respiratory', 'Pleural disease'],
  stem: [
    p(
      'A tall 22-year-old man develops sudden right-sided pleuritic chest pain while at rest. He is mildly breathless. Oxygen saturation is 96% on air, respiratory rate 18/min, blood pressure 124/76 mmHg.',
    ),
    fig('cxr-pneumo'),
    p(
      'The visible rim between the lung margin and the chest wall measures 1.4 cm at the level of the hilum. What is the most appropriate management?',
    ),
  ],
  options: options([
    'Insert a large-bore chest drain under ultrasound guidance',
    'Needle decompression in the second intercostal space',
    'Conservative management with follow-up and clear safety-netting advice',
    'Immediate referral for video-assisted thoracoscopic surgery',
  ]),
  media: { 'cxr-pneumo': film },
  reveal: {
    correct: ['C'],
    explanation: [
      p(
        'A small primary spontaneous pneumothorax (< 2 cm at the hilum) in a minimally symptomatic, stable patient can be managed **conservatively**, with follow-up imaging and advice to return if breathlessness worsens.',
      ),
      p('Needle decompression is for tension pneumothorax with haemodynamic compromise.'),
    ],
  },
});

export const noSourceExplanation = sim({
  id: 'sim-pharm-40',
  lang: 'en',
  source: `${SIMULATED_SOURCE} · Pharmacology · Q 40`,
  topics: ['Pharmacology'],
  stem: [
    p(
      'A 54-year-old woman starts clarithromycin for a chest infection. She already takes simvastatin 40 mg at night. Three days later she reports diffuse muscle aches and dark urine.',
    ),
    p('Which mechanism best explains this interaction?'),
  ],
  options: options([
    'Induction of CYP3A4 by clarithromycin, lowering simvastatin levels',
    'Inhibition of CYP3A4 by clarithromycin, raising simvastatin levels',
    'Displacement of simvastatin from plasma albumin',
    'Reduced renal tubular secretion of simvastatin',
  ]),
  reveal: {
    correct: ['B'],
    references: [],
    explanation: [],
    ai: {
      provider: 'Simulated model output',
      blocks: [
        p(
          'Clarithromycin strongly inhibits CYP3A4, the main enzyme that clears simvastatin. Simvastatin levels rise and the risk of myopathy and rhabdomyolysis increases; dark urine suggests myoglobinuria.',
        ),
      ],
    },
  },
});

export const strokeWindow = sim({
  id: 'sim-neuro-12',
  lang: 'en',
  source: `${SIMULATED_SOURCE} · Neurology · Q 12`,
  topics: ['Neurology', 'Stroke'],
  stem: [
    p(
      'A 69-year-old right-handed man was last seen well at 07:40. At 08:15 his wife found him unable to speak, with a right facial droop and a weak right arm. He arrives at the hospital at 09:05.',
    ),
    p(
      'His blood pressure is 172/96 mmHg and capillary glucose is 6.8 mmol/L. NIHSS score is 14. He takes no anticoagulants. Non-contrast CT of the head at 09:20 shows no haemorrhage and no established infarct. CT angiography shows occlusion of the proximal left middle cerebral artery (M1).',
    ),
    p('Which is the most appropriate treatment?'),
  ],
  options: options([
    'Intravenous thrombolysis now, and refer immediately for mechanical thrombectomy',
    'Mechanical thrombectomy only, because thrombolysis is contraindicated by the blood pressure',
    'Aspirin 300 mg now and admission to the stroke unit',
    'Lower the blood pressure below 140/90 mmHg before deciding on any reperfusion therapy',
  ]),
  reveal: {
    correct: ['A'],
    explanation: [
      p(
        'He is within 4.5 hours of last seen well, with no haemorrhage and a blood pressure below 185/110 mmHg, so **intravenous thrombolysis** is indicated. A proximal large-vessel occlusion also qualifies him for **thrombectomy**; the two are combined, and thrombolysis should not delay transfer.',
      ),
    ],
  },
});
