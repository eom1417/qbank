/** The last session date of every bank a session covered. */
export function lastStudiedOf(
  sessions: readonly { createdAt: string; bankIds: readonly string[] }[],
) {
  const last = new Map<string, string>();
  for (const session of sessions)
    for (const id of session.bankIds)
      if ((last.get(id) ?? '') < session.createdAt) last.set(id, session.createdAt);
  return last;
}
