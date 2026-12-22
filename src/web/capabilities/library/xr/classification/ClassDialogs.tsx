import { useState } from 'react';
import type { TagKind, TagResponse } from '../../../../../contracts/library.js';
import { ConfirmDialog } from '../../../../design-system/components/xr/core/Confirm.js';
import { SelectField, TextField } from '../../../../design-system/components/xr/core/Inputs.js';
import { fill } from '../../../../platform/i18n/fill.js';
import { useI18n } from '../../../../platform/i18n/i18n.js';
import { createTag, deleteNamed, mergeTag } from '../../taxonomy-api.js';
import { LEVEL_KEYS } from './level-name.js';
import type { RunChange } from './use-run-change.js';

interface OpenProps {
  open: boolean;
  onClose(): void;
}

type Tags = readonly TagResponse[];
const named = (tags: Tags) => tags.map((tag) => ({ value: tag.id, label: tag.name }));

export function CreateTagDialog(props: OpenProps & { tags: Tags; run: RunChange }) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [level, setLevel] = useState<TagKind>('system');
  const [parent, setParent] = useState('');
  const levels = (Object.keys(LEVEL_KEYS) as TagKind[]).map((value) => ({
    value,
    label: t(LEVEL_KEYS[value]),
  }));
  const parents = [{ value: '', label: t('xr.class.noParent') }, ...named(props.tags)];
  const save = () => {
    const input = { name: name.trim(), kind: level, parentIds: parent ? [parent] : [] };
    props.run(() => createTag(input));
    setName('');
  };
  return (
    <ConfirmDialog
      open={props.open}
      title={t('xr.class.new')}
      confirm={t('xr.class.create')}
      cancel={t('xr.class.cancel')}
      disabled={!name.trim()}
      onConfirm={save}
      onClose={props.onClose}
    >
      <div className="x-form">
        <TextField label={t('xr.class.name')} value={name} onChange={setName} />
        <SelectField
          label={t('xr.class.level')}
          value={level}
          options={levels}
          onChange={(next) => setLevel(next)}
        />
        <SelectField
          label={t('xr.class.parent')}
          value={parent}
          options={parents}
          onChange={setParent}
        />
      </div>
    </ConfirmDialog>
  );
}

interface TagDialogProps extends OpenProps {
  tag: TagResponse;
  run: RunChange;
}

/** Merging keeps the target; the merged name becomes its alias and every question stays. */
export function MergeTagDialog(props: TagDialogProps & { tags: Tags }) {
  const { t } = useI18n();
  const { tag } = props;
  const [into, setInto] = useState('');
  const others = [
    { value: '', label: t('xr.class.choose') },
    ...named(props.tags.filter((other) => other.id !== tag.id)),
  ];
  const target = props.tags.find((other) => other.id === into);
  return (
    <ConfirmDialog
      open={props.open}
      title={fill(t('xr.class.merge.title'), { name: tag.name })}
      confirm={t('xr.class.merge')}
      cancel={t('xr.class.cancel')}
      disabled={!target}
      onConfirm={() => target && props.run(() => mergeTag(tag.id, target.id))}
      onClose={props.onClose}
    >
      <SelectField
        label={t('xr.class.merge.into')}
        value={into}
        options={others}
        onChange={setInto}
      />
      {target && <p>{fill(t('xr.class.merge.note'), { into: target.name, name: tag.name })}</p>}
    </ConfirmDialog>
  );
}

/** Deleting a classification takes it off its questions; no question is deleted. */
export function DeleteTagDialog(props: TagDialogProps & { count: number }) {
  const { t } = useI18n();
  const { tag } = props;
  return (
    <ConfirmDialog
      open={props.open}
      title={fill(t('xr.class.delete.title'), { name: tag.name })}
      confirm={t('xr.class.delete')}
      cancel={t('xr.class.delete.keep')}
      tone="danger"
      onConfirm={() => props.run(() => deleteNamed('tags', tag.id))}
      onClose={props.onClose}
    >
      <p>{fill(t('xr.class.delete.note'), { n: props.count })}</p>
    </ConfirmDialog>
  );
}
