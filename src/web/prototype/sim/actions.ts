import { change, db } from './db.js';
import { snapshotOf } from './content.js';
import type { SimConfig } from './rules.js';
import {
  baseId,
  marksFrom,
  newSession,
  outcomeOf,
  type SessionKind,
  type SessionRecord,
} from './sessions.js';
import type { StoredSession } from './use-sim-session.js';

interface Start {
  kind: SessionKind;
  title: string;
  config: SimConfig;
  questionIds: string[];
  roundId?: string;
  linkId?: string;
}

/** Creates a session on the simulated server and returns its id. */
export function startSession(spec: Start): string {
  const record = newSession(
    { ...spec, questions: snapshotOf(db.get(), spec.questionIds) },
    db.get().marks,
  );
  change((d) => ({ ...d, sessions: [...d.sessions, record] }));
  return record.id;
}

/** Saves the workspace's state; marks and notes also become the learner's per-question marks. */
export function saveSession(id: string, stored: StoredSession) {
  change((d) => {
    const sessions = d.sessions.map((s) =>
      s.id === id
        ? { ...s, ...stored, finishedAt: stored.finished ? (s.finishedAt ?? Date.now()) : null }
        : s,
    );
    const saved = sessions.find((s) => s.id === id);
    return { ...d, sessions, marks: saved ? marksFrom(saved, d.marks) : d.marks };
  });
}

/** Leaves an unfinished session for good (after confirmation): it is finished as it stands. */
export function abandonSession(id: string) {
  change((d) => ({
    ...d,
    sessions: d.sessions.map((s) =>
      s.id === id ? { ...s, finished: true, finishedAt: Date.now() } : s,
    ),
  }));
}

/** Questions of a finished session that match a result (incorrect) or a mark (flagged). */
export function subsetOf(record: SessionRecord, which: 'incorrect' | 'flagged') {
  return record.questionIds.filter((id, i) =>
    which === 'incorrect'
      ? outcomeOf(id, record.items[i], record.questions) === 'incorrect'
      : (record.items[i]?.flag.on ?? false),
  );
}

/** A new Tutor session from the incorrect questions of a finished one (retry-wrong). */
export function retryIncorrect(record: SessionRecord, title: string) {
  const ids = [...new Set(subsetOf(record, 'incorrect').map(baseId))];
  return startSession({
    kind: 'study',
    title,
    config: { mode: 'tutor', timing: 'none', count: ids.length },
    questionIds: ids,
  });
}
