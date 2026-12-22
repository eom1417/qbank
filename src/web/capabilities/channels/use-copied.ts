import { useState } from 'react';

/** Copies a text and remembers that it did, so the button can say so. */
export function useCopied() {
  const [copied, setCopied] = useState(false);
  const copy = (text: string) =>
    void navigator.clipboard.writeText(text).then(() => setCopied(true));
  return { copied, copy };
}
