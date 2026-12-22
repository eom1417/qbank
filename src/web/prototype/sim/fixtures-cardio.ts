import { fig, h, list, media, options, p, SIMULATED_SOURCE, table, sim } from './blocks.js';

const inferior = media(
  'ecg-inferior',
  'ecg-inferior.svg',
  'Simulated lead II rhythm strip with ST-segment elevation after each QRS complex.',
  'Lead II on arrival (simulated strip).',
);

export const stemiRightVentricle = sim({
  id: 'sim-cardio-58',
  lang: 'en',
  source: `${SIMULATED_SOURCE} · Cardiology · Q 58`,
  topics: ['Cardiology', 'Acute coronary syndromes'],
  stem: [
    p(
      'A 64-year-old man is brought to the emergency department 50 minutes after the onset of **crushing retrosternal pain** that radiates to the jaw. He is diaphoretic and nauseated. He has type 2 diabetes and smokes 20 cigarettes a day. He took two puffs of sublingual glyceryl trinitrate in the ambulance, after which he became light-headed.',
    ),
    p(
      'On examination his blood pressure is 82/50 mmHg, pulse 54/min and regular, respiratory rate 20/min and SpO_{2} 97% on room air. The jugular venous pressure is raised to the angle of the jaw and rises further on inspiration. The lung fields are clear on auscultation. Heart sounds are soft with no murmur.',
    ),
    fig('ecg-inferior'),
    table(
      ['Test', 'Result', 'Reference range'],
      [
        ['High-sensitivity troponin I', '4,200 ng/L', '< 34 ng/L'],
        ['Potassium', '4.6 mmol/L', '3.5–5.1 mmol/L'],
        ['Creatinine', '98 µmol/L', '62–106 µmol/L'],
        ['Haemoglobin', '146 g/L', '130–170 g/L'],
      ],
      'Bloods on arrival',
    ),
    p(
      'A right-sided ECG shows 1.5 mm ST elevation in V4R. The catheter laboratory has been activated.',
    ),
    p(
      'Which of the following is the **most appropriate immediate** measure for his blood pressure while awaiting angiography?',
    ),
  ],
  options: options([
    'A further dose of sublingual glyceryl trinitrate, because ongoing ischaemic pain is the main driver of his hypotension',
    'An intravenous bolus of 0.9% sodium chloride with close reassessment of blood pressure, JVP and lung fields',
    'Intravenous furosemide 40 mg to offload the raised jugular venous pressure before the procedure',
    'Intravenous morphine titrated to pain, then a beta-blocker once the heart rate is above 60/min',
    'An infusion of noradrenaline as the first measure, avoiding any fluid because the JVP is already raised',
  ]),
  media: { 'ecg-inferior': inferior },
  reveal: {
    correct: ['B'],
    explanation: [
      p(
        'Inferior ST elevation with hypotension, a raised JVP that rises on inspiration (Kussmaul sign) and **clear lungs** is the classic triad of right ventricular infarction, confirmed here by ST elevation in V4R.',
      ),
      p(
        'The right ventricle is preload dependent. Nitrates and diuretics reduce preload and can cause profound hypotension, which is what happened after the GTN. Cautious fluid loading supports right ventricular output.',
      ),
      h('Why not the others'),
      list([
        'A and C: both reduce preload and worsen hypotension.',
        'D: a beta-blocker in a bradycardic, hypotensive patient is unsafe.',
        'E: vasopressors are added when fluid fails; withholding fluid misses the mechanism.',
      ]),
    ],
    ai: {
      provider: 'Simulated model output',
      blocks: [
        p(
          'Think of the right ventricle as a thin-walled pump that needs filling. Inferior STEMI often involves the right coronary artery, which supplies the RV. Low pressure with clear lungs points away from left-sided failure, so fluid is the first step.',
        ),
      ],
    },
  },
});

const strips = {
  'ecg-sinus': media(
    'ecg-sinus',
    'ecg-sinus.svg',
    'Simulated strip: regular narrow complexes, each preceded by a P wave.',
    'Strip A.',
  ),
  'ecg-af': media(
    'ecg-af',
    'ecg-af.svg',
    'Simulated strip: irregularly irregular narrow complexes without P waves.',
    'Strip B.',
  ),
  'ecg-flutter': media(
    'ecg-flutter',
    'ecg-flutter.svg',
    'Simulated strip: sawtooth baseline with regular narrow complexes.',
    'Strip C.',
  ),
  'ecg-vt': media(
    'ecg-vt',
    'ecg-vt.svg',
    'Simulated strip: regular broad complexes at a fast rate.',
    'Strip D.',
  ),
};

export const rhythmStrips = sim({
  id: 'sim-cardio-61',
  lang: 'en',
  source: `${SIMULATED_SOURCE} · Cardiology · Q 61`,
  topics: ['Cardiology', 'Arrhythmias'],
  stem: [
    p(
      'A 71-year-old woman has had palpitations for two days. Her pulse is regular at 150/min. Carotid sinus massage briefly slows the ventricular rate and reveals a regular atrial activity at about 300/min.',
    ),
    p('Which rhythm strip is most consistent with her rhythm?'),
  ],
  options: options([[fig('ecg-sinus')], [fig('ecg-af')], [fig('ecg-flutter')], [fig('ecg-vt')]]),
  media: strips,
  reveal: {
    correct: ['C'],
    explanation: [
      p(
        'A regular ventricular rate of 150/min with atrial activity at about 300/min is atrial flutter with 2:1 block. Vagal manoeuvres increase AV block and unmask the **sawtooth flutter waves** seen in strip C.',
      ),
      p(
        'Strip A is sinus rhythm, strip B is atrial fibrillation (irregular, no P waves) and strip D is a broad-complex tachycardia.',
      ),
    ],
  },
});

export const anionGap = sim({
  id: 'sim-renal-22',
  lang: 'en',
  source: `${SIMULATED_SOURCE} · Renal · Q 22`,
  topics: ['Renal', 'Acid–base'],
  stem: [
    p(
      'A 38-year-old man is found confused at home. Arterial blood gas on room air and serum results are shown.',
    ),
    table(
      ['Measure', 'Result'],
      [
        ['pH', '7.18'],
        ['PaCO_{2}', '3.1 kPa'],
        ['HCO_{3}^{-}', '9 mmol/L'],
        ['Na^{+}', '139 mmol/L'],
        ['Cl^{-}', '101 mmol/L'],
        ['Lactate', '1.4 mmol/L'],
        ['Measured osmolality', '338 mOsm/kg'],
        ['Calculated osmolality', '296 mOsm/kg'],
      ],
      'Arterial gas and serum chemistry',
    ),
    p('Select the **two** causes most consistent with these results.'),
  ],
  options: options([
    'Ethylene glycol ingestion',
    'Prolonged diarrhoea',
    'Methanol ingestion',
    'Renal tubular acidosis type 1',
    'Salicylate overdose without other ingestion',
  ]),
  choose: 2,
  reveal: {
    correct: ['A', 'C'],
    explanation: [
      p(
        'The anion gap is 139 − (101 + 9) = 29 mmol/L (raised) with a normal lactate, and the osmolar gap is 338 − 296 = 42 mOsm/kg. A high anion gap acidosis with a **large osmolar gap** points to a toxic alcohol: ethylene glycol or methanol.',
      ),
      p(
        'Diarrhoea and type 1 RTA cause a normal anion gap acidosis. Salicylates raise the anion gap but do not cause a large osmolar gap.',
      ),
    ],
  },
});
