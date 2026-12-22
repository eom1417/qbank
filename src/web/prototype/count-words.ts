/** "1 question", "6 questions": the counted noun, inflected in each language. */
export const enQuestions = (n: number) => (n === 1 ? '1 question' : `${n} questions`);

export function arQuestions(n: number) {
  if (n === 1) return 'سؤال واحد';
  if (n === 2) return 'سؤالان';
  const rest = n % 100;
  if (n === 0 || (rest >= 3 && rest <= 10)) return `${n} أسئلة`;
  return rest >= 11 ? `${n} سؤالًا` : `${n} سؤال`;
}
