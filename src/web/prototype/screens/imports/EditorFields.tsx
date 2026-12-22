import { Button, IconButton } from '../../../design-system/components/xr/core/Button.js';
import { Plus, X } from '../../../design-system/components/xr/core/icons.js';
import {
  SelectField,
  TextArea,
  TextField,
} from '../../../design-system/components/xr/core/Inputs.js';
import { useL } from '../../l10n.js';
import type { Draft } from '../../sim/content.js';

const letter = (i: number) => String.fromCharCode(65 + i);

/** The key after option `i` is removed: cleared if it was that option, shifted if later. */
function keyAfter(answer: string | null, i: number) {
  const at = answer === null ? -1 : answer.charCodeAt(0) - 65;
  if (at === i) return null;
  return at > i ? letter(at - 1) : answer;
}

interface FieldsProps {
  draft: Draft;
  onChange(patch: Partial<Draft>): void;
}

function Options({ draft, onChange }: FieldsProps) {
  const l = useL();
  const setAt = (i: number, text: string) =>
    onChange({ options: draft.options.map((o, k) => (k === i ? text : o)) });
  const removeAt = (i: number) =>
    onChange({
      options: draft.options.filter((_, k) => k !== i),
      answer: keyAfter(draft.answer, i),
    });
  return (
    <fieldset className="proto-form">
      <legend className="x-field-label">{l('Options', 'الخيارات')}</legend>
      {draft.options.map((o, i) => (
        <div key={i} className="proto-pair">
          <TextField
            label={l(`Option ${letter(i)}`, `الخيار ${letter(i)}`)}
            value={o}
            onChange={(t) => setAt(i, t)}
          />
          <IconButton
            icon={X}
            label={l(`Remove option ${letter(i)}`, `احذف الخيار ${letter(i)}`)}
            onClick={() => removeAt(i)}
          />
        </div>
      ))}
      {draft.options.length < 8 && (
        <Button
          size="compact"
          variant="quiet"
          icon={Plus}
          onClick={() => onChange({ options: [...draft.options, ''] })}
        >
          {l('Add option', 'أضف خيارًا')}
        </Button>
      )}
    </fieldset>
  );
}

/** The extracted question as editable text: stem, options, key and source explanation. */
export function EditorFields({ draft, onChange }: FieldsProps) {
  const l = useL();
  const keys = [
    { value: '', label: l('No answer chosen', 'لم تُختر إجابة') },
    ...draft.options.map((_, i) => ({ value: letter(i), label: letter(i) })),
  ];
  return (
    <div className="proto-form">
      <TextArea
        label={l('Question text', 'نص السؤال')}
        value={draft.stem}
        onChange={(stem) => onChange({ stem })}
      />
      <Options draft={draft} onChange={onChange} />
      <SelectField
        label={l('Correct answer', 'الإجابة الصحيحة')}
        hint={l(
          'From the book. Leave empty if the book printed none.',
          'من الكتاب. اتركها فارغة إن لم يطبع الكتاب إجابة.',
        )}
        value={draft.answer ?? ''}
        options={keys}
        onChange={(v) => onChange({ answer: v === '' ? null : v })}
      />
      <TextArea
        label={l('Explanation from the source', 'الشرح من المصدر')}
        value={draft.explanation}
        onChange={(explanation) => onChange({ explanation })}
      />
    </div>
  );
}
