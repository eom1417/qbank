import { useState } from 'react';
import { ConfirmDialog } from '../../../design-system/components/xr/core/Confirm.js';
import { SelectField, TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { arQuestions, enQuestions } from '../../count-words.js';
import { useL, type L } from '../../l10n.js';
import { useDb, type Db } from '../../sim/db.js';
import type { Tag, TagLevel } from '../../sim/data-library.js';
import { createTag, deleteTag, mergeTag, questionsWithTag } from '../../sim/library-actions.js';

interface OpenProps {
  open: boolean;
  onClose(): void;
}

function tagOptions(l: L, d: Db) {
  const levels = [
    { value: 'system' as const, label: l('Subject or system', 'مادة أو جهاز') },
    { value: 'category' as const, label: l('Main category', 'فئة رئيسية') },
    { value: 'subtopic' as const, label: l('Subtopic', 'موضوع فرعي') },
  ];
  const parents = [
    { value: '', label: l('No parent', 'دون أصل') },
    ...d.tags.map((t) => ({ value: t.id, label: t.name })),
  ];
  return { levels, parents };
}

export function CreateTagDialog({ open, onClose }: OpenProps) {
  const l = useL();
  const { levels, parents } = tagOptions(l, useDb());
  const [name, setName] = useState('');
  const [level, setLevel] = useState<TagLevel>('system');
  const [parent, setParent] = useState('');
  const save = () => {
    createTag(name.trim(), level, parent ? [parent] : []);
    setName('');
  };
  return (
    <ConfirmDialog
      open={open}
      title={l('New classification', 'تصنيف جديد')}
      confirm={l('Create', 'أنشئ')}
      cancel={l('Cancel', 'إلغاء')}
      disabled={!name.trim()}
      onConfirm={save}
      onClose={onClose}
    >
      <div className="proto-form">
        <TextField label={l('Name', 'الاسم')} value={name} onChange={setName} />
        <SelectField
          label={l('Level', 'المستوى')}
          value={level}
          options={levels}
          onChange={(v) => setLevel(v)}
        />
        <SelectField
          label={l('Parent', 'الأصل')}
          value={parent}
          options={parents}
          onChange={setParent}
        />
      </div>
    </ConfirmDialog>
  );
}

export function MergeTagDialog({ tag, open, onClose }: OpenProps & { tag: Tag }) {
  const l = useL();
  const d = useDb();
  const [into, setInto] = useState('');
  const others = [
    { value: '', label: l('Choose', 'اختر') },
    ...d.tags.filter((t) => t.id !== tag.id).map((t) => ({ value: t.id, label: t.name })),
  ];
  const target = d.tags.find((t) => t.id === into);
  const after = new Set([
    ...questionsWithTag(d, tag.id),
    ...(into ? questionsWithTag(d, into) : []),
  ]).size;
  return (
    <ConfirmDialog
      open={open}
      title={l(`Merge “${tag.name}”`, `دمج «${tag.name}»`)}
      confirm={l('Merge', 'ادمج')}
      cancel={l('Cancel', 'إلغاء')}
      onConfirm={() => into && mergeTag(tag.id, into)}
      onClose={onClose}
    >
      <SelectField label={l('Into', 'في')} value={into} options={others} onChange={setInto} />
      {target && (
        <p>
          {l(
            `“${target.name}” stays and keeps “${tag.name}” as an alias. It will have ${enQuestions(after)}. No question is deleted.`,
            `يبقى «${target.name}» ويحتفظ بـ«${tag.name}» اسمًا بديلًا. سيضم ${arQuestions(after)}. لا يُحذف أي سؤال.`,
          )}
        </p>
      )}
    </ConfirmDialog>
  );
}

export function DeleteTagDialog({ tag, open, onClose }: OpenProps & { tag: Tag }) {
  const l = useL();
  const n = questionsWithTag(useDb(), tag.id).length;
  return (
    <ConfirmDialog
      open={open}
      title={l(`Delete “${tag.name}”?`, `حذف «${tag.name}»؟`)}
      confirm={l('Delete classification', 'احذف التصنيف')}
      cancel={l('Keep it', 'أبقِه')}
      tone="danger"
      onConfirm={() => deleteTag(tag.id)}
      onClose={onClose}
    >
      <p>
        {l(
          `Questions stay. ${n} lose this classification.`,
          `تبقى الأسئلة. ${n} تفقد هذا التصنيف.`,
        )}
      </p>
    </ConfirmDialog>
  );
}
