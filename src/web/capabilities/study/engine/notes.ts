/**
 * The account's private note on the shown question: the latest of its review notes (M7.8).
 * Saving adds a note, so earlier ones are kept. Invited learners have none on the server yet
 * (BE-1): loading finds nothing and saving is refused, which the notes panel says.
 */
import { useEffect, useState } from 'react';
import type { NoteView } from '../../../../contracts/review.js';
import { addNote, fetchNotes } from '../../review/api.js';

/** The newest note's text, or nothing. */
const latest = (notes: readonly NoteView[]) =>
  [...notes].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).at(-1)?.body ?? '';

export function useQuestionNote(questionId: string | null) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!questionId || questionId in notes) return;
    fetchNotes(questionId).then(
      (loaded) => setNotes((all) => ({ ...all, [questionId]: latest(loaded.notes) })),
      () => setNotes((all) => ({ ...all, [questionId]: '' })),
    );
  }, [questionId, notes]);
  const note = questionId ? (notes[questionId] ?? '') : '';
  const save = async (text: string) => {
    if (!questionId) throw new Error('no question');
    const saved = await addNote(questionId, text, []);
    setNotes((all) => ({ ...all, [questionId]: latest(saved.notes) || text }));
  };
  return { note, save };
}
