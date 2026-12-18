/** What these rules read of a session and of one of its items. */
interface ViewedSession {
  mode: 'tutor' | 'exam';
  status: 'active' | 'finished';
  library_owner_id: string | null;
}

/**
 * When the solution may be seen: in Tutor once this item is answered (FR-12-003), in an exam
 * only after it was submitted (FR-13-006, FR-07-010, UAT-051).
 */
export const solutionShown = (session: ViewedSession, item: { answered_at: Date | null }) =>
  session.mode === 'exam' ? session.status === 'finished' : item.answered_at !== null;

/**
 * Who solves (M34 Q65, M43): the owner in their own library sees every picture; an invited
 * learner sees only placed ones, as through a share.
 */
export const audienceOf = (session: ViewedSession): 'owner' | 'shared' =>
  session.library_owner_id === null ? 'owner' : 'shared';
