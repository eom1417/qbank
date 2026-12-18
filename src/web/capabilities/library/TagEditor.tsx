import { useState } from 'react';
import type { TagKind, TagResponse } from '../../../contracts/library.js';
import {
  Alert,
  Button,
  Checkbox,
  ConfirmButton,
  MutedText,
  Row,
  SelectField,
  Stack,
  TextField,
} from '../../design-system/index.js';
import { useAction } from '../../platform/forms/use-submit.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { mergeTag, updateTag } from './taxonomy-api.js';

// M51: one classification placed by hand: its level, what it sits under (several allowed), its
// other names, or merged into another. The server refuses a cycle or another account's tag.

const LEVELS = ['', 'system', 'category', 'subtopic'] as const;

interface TagEditorProps {
  tag: TagResponse;
  tags: readonly TagResponse[];
  onDone(): Promise<unknown>;
}

const splitAliases = (text: string) =>
  text
    .split(/[,،]/)
    .map((alias) => alias.trim())
    .filter((alias) => alias.length > 0);

interface ParentsProps {
  others: readonly TagResponse[];
  parents: readonly string[];
  onToggle(id: string): void;
}

/** What the classification sits under: any of the owner's other classifications, several allowed. */
function ParentsField({ others, parents, onToggle }: ParentsProps) {
  const { t } = useI18n();
  return (
    <fieldset className="qb-choices">
      <legend className="qb-field__label">{t('classes.parents')}</legend>
      {others.length === 0 && <MutedText>{t('classes.noParents')}</MutedText>}
      {others.map((other) => (
        <Checkbox
          key={other.id}
          label={other.name}
          checked={parents.includes(other.id)}
          onChange={() => onToggle(other.id)}
        />
      ))}
    </fieldset>
  );
}

/** Merging into another classification: chosen first, then confirmed. */
function MergeRow({
  others,
  onMerge,
}: {
  others: readonly TagResponse[];
  onMerge(into: string): void;
}) {
  const { t } = useI18n();
  const [into, setInto] = useState('');
  return (
    <Row>
      <SelectField
        label={t('classes.mergeInto')}
        value={into}
        onChange={(event) => setInto(event.target.value)}
        options={[
          { value: '', label: t('classes.mergeNone') },
          ...others.map((other) => ({ value: other.id, label: other.name })),
        ]}
      />
      {into !== '' && (
        <ConfirmButton
          label={t('classes.merge')}
          confirmLabel={t('classes.confirmMerge')}
          onConfirm={() => onMerge(into)}
        />
      )}
    </Row>
  );
}

export function TagEditor({ tag, tags, onDone }: TagEditorProps) {
  const { t } = useI18n();
  const [kind, setKind] = useState<string>(tag.kind ?? '');
  const [parents, setParents] = useState<string[]>(tag.parentIds);
  const [aliases, setAliases] = useState(tag.aliases.join(', '));
  const others = tags.filter((other) => other.id !== tag.id);
  const action = useAction(async (change: () => Promise<unknown>) => {
    await change();
    await onDone();
  });
  const run = (change: () => Promise<unknown>) => action.run(change);
  const toggle = (id: string) =>
    setParents((now) => (now.includes(id) ? now.filter((p) => p !== id) : [...now, id]));
  const save = () =>
    run(() =>
      updateTag(tag.id, {
        kind: kind === '' ? null : (kind as TagKind),
        parentIds: parents,
        aliases: splitAliases(aliases),
      }),
    );
  return (
    <Stack>
      <SelectField
        label={t('classes.level')}
        value={kind}
        onChange={(event) => setKind(event.target.value)}
        options={LEVELS.map((level) => ({
          value: level,
          label: t(level === '' ? 'classes.level.none' : `classes.level.${level}`),
        }))}
      />
      <ParentsField others={others} parents={parents} onToggle={toggle} />
      <TextField
        label={t('classes.aliases')}
        value={aliases}
        maxLength={1000}
        onChange={(event) => setAliases(event.target.value)}
      />
      <Button busy={action.busy} onClick={() => void save()}>
        {t('settings.save')}
      </Button>
      <MergeRow others={others} onMerge={(into) => void run(() => mergeTag(tag.id, into))} />
      {action.error && <Alert tone="error">{t(action.error)}</Alert>}
    </Stack>
  );
}
