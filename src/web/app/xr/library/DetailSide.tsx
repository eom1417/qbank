import { useCallback, useState } from 'react';
import type { NoteView } from '../../../../contracts/review.js';
import {
  fetchMastery,
  fetchQuestionMark,
  setQuestionMark,
} from '../../../capabilities/library/browse-api.js';
import { addNote, fetchNotes } from '../../../capabilities/review/api.js';
import { labelsOf } from '../../../capabilities/review/note-labels.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Switch } from '../../../design-system/components/xr/core/Choice.js';
import { InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { Check } from '../../../design-system/components/xr/core/icons.js';
import { TextArea, TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { PageSection, Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { Problem } from '../../../capabilities/library/xr/Problem.js';

type Mark = { flagged?: boolean; favorite?: boolean };

function useDate() {
  const { locale } = useI18n();
  const format = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
  return (iso: string) => format.format(new Date(iso));
}

/** The owner's flag and favourite, each saved at once by the server. */
function MarkSwitches({ id }: { id: string }) {
  const { t } = useI18n();
  const { state } = useQuery(useCallback(() => fetchQuestionMark(id), [id]));
  const [saved, setSaved] = useState<Mark | null>(null);
  const shown = saved ?? (state.status === 'ready' ? state.data : null);
  const save = useAction(async (mark: Mark) => setSaved(await setQuestionMark(id, mark)));
  if (!shown) return null;
  return (
    <>
      <Switch
        label={t('xr.q.flagged')}
        checked={shown.flagged === true}
        onChange={(flagged) => void save.run({ flagged })}
      />
      <Switch
        label={t('xr.q.favourite')}
        checked={shown.favorite === true}
        onChange={(favorite) => void save.run({ favorite })}
      />
      <Problem error={save.error} />
    </>
  );
}

/** A note's date, then its labels (FR-09-009). */
const noteMeta = (n: NoteView, date: (iso: string) => string) =>
  [date(n.createdAt), ...n.labels].join(' · ');

/** Notes on the question (the reader's own), newest last, each with its date and labels. */
export function NoteList({ notes }: { notes: readonly NoteView[] }) {
  const { t } = useI18n();
  const date = useDate();
  if (notes.length === 0) return null;
  return (
    <Rows label={t('xr.lib.notes')}>
      {notes.map((n) => (
        <Row key={n.id} title={<bdi>{n.body}</bdi>} meta={noteMeta(n, date)} />
      ))}
    </Rows>
  );
}

/** The notes, and a new one with optional labels. */
function Notes({ id }: { id: string }) {
  const { t } = useI18n();
  const { state, reload } = useQuery(useCallback(() => fetchNotes(id), [id]));
  const [note, setNote] = useState('');
  const [labels, setLabels] = useState('');
  const [saved, setSaved] = useState(false);
  const save = useAction(async () => {
    await addNote(id, note.trim(), labelsOf(labels));
    setNote('');
    setLabels('');
    setSaved(true);
    reload();
  });
  return (
    <>
      <NoteList notes={state.status === 'ready' ? state.data.notes : []} />
      <TextArea
        label={t('xr.q.myNote')}
        value={note}
        onChange={(next) => {
          setNote(next);
          setSaved(false);
        }}
      />
      <TextField
        label={t('xr.g5.note.labels')}
        hint={t('xr.g5.note.labels.hint')}
        value={labels}
        onChange={setLabels}
      />
      <div className="x-actions">
        <Button size="compact" onClick={() => void save.run()} disabled={!note.trim() || save.busy}>
          {t('xr.q.saveNote')}
        </Button>
        {saved && (
          <InlineStatus tone="quiet" icon={Check}>
            {t('xr.q.saved')}
          </InlineStatus>
        )}
      </div>
      <Problem error={save.error} />
    </>
  );
}

/** My marks · private: flag, favourite and notes, never seen by anyone else. */
export function MyMarks({ id }: { id: string }) {
  const { t } = useI18n();
  return (
    <PageSection title={t('xr.q.myMarks')}>
      <div className="x-form">
        <MarkSwitches id={id} />
        <Notes id={id} />
      </div>
    </PageSection>
  );
}

/** How many times the learner answered it, their level and when it is due again (M11). */
export function Attempts({ id }: { id: string }) {
  const { t } = useI18n();
  const date = useDate();
  const { state } = useQuery(useCallback(() => fetchMastery(id), [id]));
  if (state.status !== 'ready') return null;
  const m = state.data;
  return (
    <PageSection title={fill(t('xr.q.attempts'), { n: m.attempts })}>
      <Rows label={fill(t('xr.q.attempts'), { n: m.attempts })}>
        <Row title={t('xr.q.level')} aside={t(`xr.q.level.${m.level}`)} />
        {m.dueAt && <Row title={t('xr.q.dueOn')} aside={date(m.dueAt)} />}
      </Rows>
    </PageSection>
  );
}
