import { useEffect, useMemo, useRef, useState } from 'react';
import { useXrText } from '../../design-system/components/xr/i18n/text.js';
import type { MapFilter } from '../../design-system/components/xr/study/map-model.js';
import { Workspace } from '../../design-system/components/xr/study/Workspace.js';
import { useL } from '../l10n.js';
import { go } from '../router.js';
import { useSettings } from '../settings.js';
import { saveSession } from '../sim/actions.js';
import { useDb } from '../sim/db.js';
import { outcomeOf, questionIn, type SessionRecord } from '../sim/sessions.js';
import { useAssist } from '../sim/use-assist.js';
import { useSimSession, type StoredSession } from '../sim/use-sim-session.js';
import { TakeResult } from './entry/TakeResult.js';
import { StateScreen } from './StateScreen.js';

const FILTERS: Record<string, MapFilter> = {
  incorrect: 'incorrect',
  flagged: 'marked',
  unanswered: 'unanswered',
};

/** Where leaving goes: results once finished, the share result for a take, else the hub. */
function afterSession(record: SessionRecord, finished: boolean) {
  if (record.kind === 'take')
    return finished ? `#/t/result?id=${record.id}` : `#/t?token=${record.linkId}`;
  return finished ? `#/results?id=${record.id}` : '#/study';
}

/** The simulated network from the prototype controls: latency and one-shot failure. */
export function useNet() {
  const { settings, update } = useSettings();
  return {
    latency: settings.latency,
    takeFailure: () => {
      if (!settings.failNext) return false;
      update({ failNext: false });
      return true;
    },
  };
}

/** Reviewing a subset opens at its first matching question. */
function storedFor(record: SessionRecord, filter: string | null, at: number): StoredSession {
  if (record.finished && at >= 0 && at < record.questionIds.length)
    return { ...record, position: at };
  const first = record.questionIds.findIndex((id, i) =>
    filter === 'flagged'
      ? record.items[i]?.flag.on
      : outcomeOf(id, record.items[i], record.questions) === filter,
  );
  const position = record.finished && filter && first >= 0 ? first : record.position;
  return { ...record, position };
}

interface RunningProps {
  record: SessionRecord;
  filter: string | null;
  at: number;
}

function Running({ record, filter, at }: RunningProps) {
  const t = useXrText();
  const l = useL();
  const { settings, update } = useSettings();
  const net = useNet();
  const questions = useMemo(
    () => record.questionIds.map((id) => questionIn(record.questions, id)),
    [record.questionIds, record.questions],
  );
  const [stored] = useState(() => storedFor(record, filter, at));
  const wasFinished = useRef(record.finished);
  const base = useSimSession(record.config, questions, net, t('save.markFailed'), {
    stored,
    onSave: (next) => saveSession(record.id, next),
    limited: record.kind === 'take',
  });
  const ai = useAssist(net, l);
  const id = base.question.id;
  const session = { ...base, assist: ai.assistFor(id), reveal: ai.withAi(id, base.reveal) };
  const finished = session.rules.review;
  useEffect(() => {
    if (finished && !wasFinished.current) go(afterSession(record, true));
  }, [finished, record]);
  return (
    <Workspace
      session={session}
      prefs={settings.prefs}
      onPrefs={(prefs) => update({ prefs })}
      onExit={() => go(afterSession(record, finished))}
      startFilter={filter ? FILTERS[filter] : undefined}
    />
  );
}

/** A stored session in the real workspace: resumes exactly where it was left. */
export function SessionScreen({ params }: { params: URLSearchParams }) {
  const d = useDb();
  const record = d.sessions.find((s) => s.id === params.get('id'));
  if (!record) return <StateScreen kind="not-found" />;
  // A finished take shows only what its policy allows, never the review workspace.
  if (record.kind === 'take' && record.finished)
    return <TakeResult params={new URLSearchParams({ id: record.id })} />;
  const filter = params.get('filter');
  const at = Number(params.get('at') ?? -1);
  const key = `${record.id}-${filter ?? ''}-${at}`;
  return <Running key={key} record={record} filter={filter} at={at} />;
}
