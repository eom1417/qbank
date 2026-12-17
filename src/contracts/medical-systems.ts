// M42: the medical systems a study filter offers apart from topics. A tag with one of these names
// (any case) is a system, every other tag a topic; the classifier names systems the same way.

export const MEDICAL_SYSTEMS = [
  'Adolescent Medicine',
  'Allergy',
  'Cardiology',
  'Critical Care',
  'Dermatology',
  'Emergency Medicine',
  'Endocrinology',
  'Ethics',
  'Gastroenterology',
  'Genetics',
  'Growth and Development',
  'Hematology',
  'Immunology',
  'Infectious Diseases',
  'Metabolic Disorders',
  'Neonatology',
  'Nephrology',
  'Neurology',
  'Nutrition',
  'Oncology',
  'Ophthalmology',
  'Orthopedics',
  'Otolaryngology',
  'Psychiatry',
  'Pulmonology',
  'Research and Statistics',
  'Rheumatology',
  'Surgery',
  'Toxicology',
  'Urology',
] as const;

const SYSTEMS = new Set(MEDICAL_SYSTEMS.map((name) => name.toLowerCase()));

/** Whether a tag names a medical system rather than a topic. */
export const isSystemTag = (name: string) => SYSTEMS.has(name.trim().toLowerCase());
