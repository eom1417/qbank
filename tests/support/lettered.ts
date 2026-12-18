/** Options lettered A, B, C… with these texts, each labelled by its bare letter. */
export const lettered = (texts: readonly string[]) =>
  texts.map((text, at) => {
    const letter = String.fromCharCode(65 + at);
    return { letter, label: letter, text };
  });
