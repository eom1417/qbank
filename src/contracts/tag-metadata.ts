// M42: a tag naming the book (its exam, year or source) is metadata, not a classification of
// what a question tests; the books and years filter covers it. Generic: no subject names here.

const METADATA = /^(exam|year|source)\b|\b(19|20)\d{2}\b/i;

/** Whether a tag names the book (exam, year, source) rather than what a question tests. */
export const isMetadataTag = (name: string) => METADATA.test(name);
