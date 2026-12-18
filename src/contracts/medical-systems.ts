// M42: the medical systems a study filter offers apart from topics. A tag with one of these names
// (any case) is a system, an exam, year or source tag is metadata, every other tag a topic; the
// classifier names systems the same way.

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

/** Exam, year and source names are a book's metadata, never a medical label (M41, M42). */
const METADATA = /^(exam|year|source)\b|\b(19|20)\d{2}\b/i;

/** Whether a tag names the book (exam, year, source) rather than medicine. */
export const isMetadataTag = (name: string) => METADATA.test(name);
