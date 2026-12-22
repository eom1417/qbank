import { useRef, useState } from 'react';
import { InlineStatus } from '../core/Feedback.js';
import { Check, CloudOff, Lock } from '../core/icons.js';
import { useXrText } from '../i18n/text.js';

type NoteState = 'saved' | 'editing' | 'saving' | 'failed';
const SETTLE_MS = 800;

function useAutosave(note: string, onSave: (text: string) => Promise<void>) {
  const [text, setText] = useState(note);
  const [state, setState] = useState<NoteState>('saved');
  const timer = useRef(0);
  const save = (value: string) => {
    setState('saving');
    onSave(value).then(
      () => setState('saved'),
      () => setState('failed'),
    );
  };
  const change = (value: string) => {
    setText(value);
    setState('editing');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => save(value), SETTLE_MS);
  };
  return { text, state, save, change };
}

function SaveLine({
  state,
  hasText,
  onRetry,
}: {
  state: NoteState;
  hasText: boolean;
  onRetry(): void;
}) {
  const t = useXrText();
  if (state === 'saving') return <InlineStatus tone="quiet">{t('save.saving')}</InlineStatus>;
  if (state === 'failed')
    return (
      <button type="button" className="x-linkbtn" onClick={onRetry}>
        <InlineStatus tone="danger" icon={CloudOff}>
          {t('save.failedRetry')}
        </InlineStatus>
      </button>
    );
  if (state === 'saved' && hasText)
    return (
      <InlineStatus tone="quiet" icon={Check}>
        {t('save.saved')}
      </InlineStatus>
    );
  return null;
}

/**
 * The learner's private note on this question: autosaves after typing stops, shows honest
 * save state and keeps the text on failure so nothing typed is lost. Keyed by question.
 */
export function NotesPanel(props: { note: string; onSave(text: string): Promise<void> }) {
  const t = useXrText();
  const { text, state, save, change } = useAutosave(props.note, props.onSave);
  return (
    <div className="x-notes">
      <label className="x-field">
        <span className="x-field-label">{t('notes.label')}</span>
        <textarea
          dir="auto"
          className="x-input"
          value={text}
          placeholder={t('notes.placeholder')}
          onChange={(event) => change(event.target.value)}
          onBlur={() => {
            if (state === 'editing') save(text);
          }}
        />
      </label>
      <div className="x-notes-foot">
        <span className="x-notes-private">
          <Lock className="x-icon x-icon--s" aria-hidden="true" />
          {t('notes.private')}
        </span>
        <SaveLine state={state} hasText={text !== ''} onRetry={() => save(text)} />
      </div>
    </div>
  );
}
