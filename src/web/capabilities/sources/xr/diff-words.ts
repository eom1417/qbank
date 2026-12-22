// FR-10-003: two alike questions side by side; the words only one of them has are marked, and
// the words that turn a question around (except, not, least) are marked strongly.

export interface DiffWord {
  text: string;
  differs: boolean;
  strong: boolean;
}

const bare = (word: string) => word.toLowerCase().replace(/[.,:;?]+$/, '');

/** `text` word by word (spaces kept), each marked when `other` lacks it. */
export function diffWords(text: string, other: string): DiffWord[] {
  const theirs = new Set(other.toLowerCase().split(/[\s.,:;?]+/));
  return text.split(/(\s+)/).map((word) => {
    const differs = word.trim() !== '' && !theirs.has(bare(word));
    return { text: word, differs, strong: differs && /except|not|least/i.test(word) };
  });
}
