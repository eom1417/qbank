/**
 * The account's private note on the shown question: the latest of its notes (M7.8). Saving
 * adds a note, so earlier ones are kept. Read and written through the session item, so an
 * invited learner keeps their own private notes too (BE-1), never seen by the owner.
 */
import { useEffect, useState } from 'react';
import type { NoteView } from '../../../../contracts/review.js';
import { addItemNote, fetchItemNotes } from '../api.js';

/** The newest note's text, or nothing. */
const latest = (notes: readonly NoteView[]) =>
  [...notes].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).at(-1)?.body ?? '';

export function useQuestionNote(sessionId: string, position: number, questionId: string | null) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!questionId || position < 0 || questionId in notes) return;
    fetchItemNotes(sessionId, position).then(
      (loaded) => setNotes((all) => ({ ...all, [questionId]: latest(loaded.notes) })),
      () => setNotes((all) => ({ ...all, [questionId]: '' })),
    );
  }, [sessionId, position, questionId, notes]);
  const note = questionId ? (notes[questionId] ?? '') : '';
  const save = async (text: string) => {
    if (!questionId) throw new Error('no question');
    const saved = await addItemNote(sessionId, position, text);
    setNotes((all) => ({ ...all, [questionId]: latest(saved.notes) || text }));
  };
  return { note, save };
}
