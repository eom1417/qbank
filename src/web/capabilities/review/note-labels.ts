/** A note's labels as typed: comma separated; Arabic keyboards type «،», so either separates. */
export const labelsOf = (text: string) =>
  text
    .split(/[,،]/)
    .map((l) => l.trim())
    .filter(Boolean);
