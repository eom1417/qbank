import { Button, IconButton } from '../../../design-system/components/xr/core/Button.js';
import { Plus, X } from '../../../design-system/components/xr/core/icons.js';
import {
  SelectField,
  TextArea,
  TextField,
} from '../../../design-system/components/xr/core/Inputs.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { keyAfter, letter, type Draft } from './editor-model.js';

/** The server keeps at most ten options (A–J). */
const MAX_OPTIONS = 10;

interface FieldsProps {
  draft: Draft;
  onChange(patch: Partial<Draft>): void;
}

function Options({ draft, onChange }: FieldsProps) {
  const { t } = useI18n();
  const setAt = (i: number, text: string) =>
    onChange({ options: draft.options.map((o, k) => (k === i ? text : o)) });
  const removeAt = (i: number) =>
    onChange({
      options: draft.options.filter((_, k) => k !== i),
      answer: keyAfter(draft.answer, i),
    });
  return (
    <fieldset className="x-form">
      <legend className="x-field-label">{t('xr.imp.ed.options')}</legend>
      {draft.options.map((o, i) => (
        <div key={i} className="x-pair">
          <TextField
            label={fill(t('xr.imp.ed.option'), { l: letter(i) })}
            value={o}
            onChange={(text) => setAt(i, text)}
          />
          <IconButton
            icon={X}
            label={fill(t('xr.imp.ed.option.remove'), { l: letter(i) })}
            onClick={() => removeAt(i)}
          />
        </div>
      ))}
      {draft.options.length < MAX_OPTIONS && (
        <Button
          size="compact"
          variant="quiet"
          icon={Plus}
          onClick={() => onChange({ options: [...draft.options, ''] })}
        >
          {t('xr.imp.ed.option.add')}
        </Button>
      )}
    </fieldset>
  );
}

/** The extracted question as editable text: stem, options, key and source explanation. */
export function EditorFields({ draft, onChange }: FieldsProps) {
  const { t } = useI18n();
  const keys = [
    { value: '', label: t('xr.imp.ed.key.none') },
    ...draft.options.map((_, i) => ({ value: letter(i), label: letter(i) })),
  ];
  return (
    <div className="x-form">
      <TextArea
        label={t('xr.imp.ed.stem')}
        value={draft.stem}
        onChange={(stem) => onChange({ stem })}
      />
      <Options draft={draft} onChange={onChange} />
      <SelectField
        label={t('xr.imp.ed.key')}
        hint={t('xr.imp.ed.key.hint')}
        value={draft.answer ?? ''}
        options={keys}
        onChange={(v) => onChange({ answer: v === '' ? null : v })}
      />
      <TextArea
        label={t('xr.imp.ed.explanation')}
        value={draft.explanation}
        onChange={(explanation) => onChange({ explanation })}
      />
    </div>
  );
}
