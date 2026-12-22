import { useEffect, useMemo, useRef, useState } from 'react';
import type { ItemState, MarkKind, Rules } from '../../design-system/components/xr/study/model.js';
import type { StudySession } from '../../design-system/components/xr/study/session.js';
import type { SimQuestion } from './blocks.js';
import {
  cellsOf,
  editable,
  freshItem,
  revealed,
  SECONDS_PER_QUESTION,
  totalSeconds,
  withChoice,
  withElimination,
  type SimConfig,
} from './rules.js';

/** The simulated network: delay and one-shot failure injection from the prototype panel. */
export interface SimNetwork {
  latency: number;
  takeFailure(): boolean;
}

interface SimState {
  position: number;
  items: ItemState[];
  finished: boolean;
  startedAt: number;
  questionStartedAt: number;
  saveProblem: string | null;
  pending: number;
}

/** What the server keeps between visits (the rest is this page's own state). */
export type StoredSession = Pick<
  SimState,
  'position' | 'items' | 'finished' | 'startedAt' | 'questionStartedAt'
>;

/** A pending save is not kept: on return the last confirmed value shows. */
const settled = (item: ItemState): ItemState => ({
  ...item,
  flag: { on: item.flag.on, status: 'idle' },
  mark: { on: item.mark.on, status: 'idle' },
  fav: { on: item.fav.on, status: 'idle' },
});

const start = (stored: StoredSession): SimState => ({
  ...stored,
  items: stored.items.map(settled),
  saveProblem: null,
  pending: 0,
});

type SetSim = (update: (s: SimState) => SimState) => void;

const patchItem = (s: SimState, at: number, change: (item: ItemState) => ItemState): SimState => ({
  ...s,
  items: s.items.map((item, i) => (i === at ? change(item) : item)),
});

/** Forward-only timing locks every question left behind (DEC-07). */
function moveTo(s: SimState, to: number, forwardOnly: boolean): SimState {
  if (to === s.position || to < 0 || to >= s.items.length) return s;
  if (s.finished || !forwardOnly) return { ...s, position: to };
  if (to < s.position) return s;
  const items = s.items.map((item, i) => (i < to ? { ...item, locked: true } : item));
  return { ...s, items, position: to, questionStartedAt: Date.now() };
}

/** Optimistic mark: shows at once, settles after the simulated round trip, reverts on failure. */
function toggleMark(set: SetSim, s: SimState, kind: MarkKind, net: SimNetwork, failText: string) {
  const at = s.position;
  const before = s.items[at]?.[kind].on ?? false;
  const fails = net.takeFailure();
  set((x) => ({
    ...patchItem(x, at, (item) => ({ ...item, [kind]: { on: !before, status: 'pending' } })),
    pending: x.pending + 1,
  }));
  window.setTimeout(() => {
    set((x) => ({
      ...patchItem(x, at, (item) => ({
        ...item,
        [kind]: fails ? { on: before, status: 'failed' } : { on: item[kind].on, status: 'idle' },
      })),
      pending: x.pending - 1,
      saveProblem: fails ? failText : null,
    }));
  }, net.latency);
}

function useDeadline(config: SimConfig, s: SimState, set: SetSim) {
  const deadline = useMemo(() => {
    if (config.timing === 'total') return s.startedAt + totalSeconds(config) * 1000;
    if (config.timing === 'per_question') return s.questionStartedAt + SECONDS_PER_QUESTION * 1000;
    return undefined;
  }, [config, s.startedAt, s.questionStartedAt]);
  useEffect(() => {
    if (deadline === undefined || s.finished) return;
    const id = window.setTimeout(
      () => {
        set((x) => {
          const last = x.position >= x.items.length - 1;
          if (config.timing === 'total' || last) return { ...x, finished: true };
          return moveTo(x, x.position + 1, true);
        });
      },
      Math.max(0, deadline - Date.now()),
    );
    return () => window.clearTimeout(id);
  }, [deadline, s.finished, config.timing, set]);
  return deadline;
}

function useRules(
  config: SimConfig,
  s: SimState,
  deadline: number | undefined,
  limited: boolean,
): Rules {
  return useMemo(
    () => ({
      limited,
      mode: config.mode,
      review: s.finished,
      forwardOnly: config.timing === 'per_question' && !s.finished,
      usesMark: config.mode === 'exam',
      deadline: s.finished ? undefined : deadline,
      startedAt: s.startedAt,
    }),
    [config.mode, config.timing, s.finished, s.startedAt, deadline, limited],
  );
}

export interface SimSessionOptions {
  stored: StoredSession;
  /** Called with every change, as the server would persist it. */
  onSave(stored: StoredSession): void;
  limited: boolean;
}

/** Persists every change (answers, marks, highlights, position) as the server would. */
function useSave(s: SimState, onSave: (stored: StoredSession) => void) {
  const saveRef = useRef(onSave);
  useEffect(() => {
    saveRef.current = onSave;
  });
  const { position, items, finished, startedAt, questionStartedAt } = s;
  useEffect(() => {
    saveRef.current({ position, items, finished, startedAt, questionStartedAt });
  }, [position, items, finished, startedAt, questionStartedAt]);
}

/** A complete simulated session behind the workspace's StudySession contract. */
export function useSimSession(
  config: SimConfig,
  questions: readonly SimQuestion[],
  net: SimNetwork,
  failText: string,
  options: SimSessionOptions,
): StudySession {
  const [s, setS] = useState(() => start(options.stored));
  const set: SetSim = setS;
  const netRef = useRef(net);
  useEffect(() => {
    netRef.current = net;
  });
  useSave(s, options.onSave);
  const deadline = useDeadline(config, s, set);
  const rules = useRules(config, s, deadline, options.limited);
  const q = questions[s.position] as SimQuestion;
  const item = s.items[s.position] ?? freshItem();
  const edit = (change: (i: ItemState) => ItemState) => {
    if (editable(item, s.finished)) set((x) => patchItem(x, x.position, change));
  };
  return {
    rules,
    total: questions.length,
    position: s.position,
    question: q.view,
    state: item,
    reveal: revealed(config.mode, item, s.finished) ? q.reveal : null,
    cells: cellsOf(questions, s.items, config.mode, s.finished),
    unsaved: s.pending,
    saveProblem: s.saveProblem,
    go: (to) => set((x) => moveTo(x, to, rules.forwardOnly)),
    choose: (letters) => edit((i) => withChoice(i, letters)),
    eliminate: (letters) => edit((i) => withElimination(i, letters)),
    submit: () => edit((i) => ({ ...i, submitted: i.chosen.length > 0 })),
    toggle: (kind: MarkKind) => toggleMark(set, s, kind, netRef.current, failText),
    saveNote: (text) => saveNote(set, s.position, text, netRef.current),
    setHighlights: (list) =>
      set((x) => patchItem(x, x.position, (i) => ({ ...i, highlights: list }))),
    report: () => set((x) => patchItem(x, x.position, (i) => ({ ...i, reported: true }))),
    finish: () => set((x) => ({ ...x, finished: true })),
  };
}

function saveNote(set: SetSim, at: number, text: string, net: SimNetwork): Promise<void> {
  const fails = net.takeFailure();
  return new Promise((resolve, reject) => {
    window.setTimeout(() => {
      if (fails) return reject(new Error('simulated failure'));
      set((x) => patchItem(x, at, (i) => ({ ...i, note: text })));
      resolve();
    }, net.latency);
  });
}
