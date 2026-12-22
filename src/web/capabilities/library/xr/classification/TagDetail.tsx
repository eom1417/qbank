import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { TagResponse } from '../../../../../contracts/library.js';
import { Button } from '../../../../design-system/components/xr/core/Button.js';
import { Badge, Callout } from '../../../../design-system/components/xr/core/Feedback.js';
import {
  Combine,
  Search,
  Sparkles,
  Trash2,
  TriangleExclamationPoint,
} from '../../../../design-system/components/xr/core/icons.js';
import { SelectField, TextField } from '../../../../design-system/components/xr/core/Inputs.js';
import { PageSection } from '../../../../design-system/components/xr/shell/AppShell.js';
import { questionCount } from '../../../../platform/i18n/count-words.js';
import { fill } from '../../../../platform/i18n/fill.js';
import { useI18n, type MessageKey } from '../../../../platform/i18n/i18n.js';
import { updateTag } from '../../taxonomy-api.js';
import { DeleteTagDialog, MergeTagDialog } from './ClassDialogs.js';
import { levelKey } from './level-name.js';
import type { ClassificationData } from './use-classification.js';
import { useRunChange } from './use-run-change.js';

interface PartProps {
  tag: TagResponse;
  onChanged(): void;
}

function Problem({ error }: { error: MessageKey | null }) {
  const { t } = useI18n();
  if (!error) return null;
  return (
    <Callout icon={TriangleExclamationPoint} tone="warning">
      {t(error)}
    </Callout>
  );
}

function NameAndAliases({ tag, onChanged }: PartProps) {
  const { t } = useI18n();
  const [name, setName] = useState(tag.name);
  const [alias, setAlias] = useState('');
  const change = useRunChange(onChanged);
  const unchanged = !name.trim() || name === tag.name;
  const addAlias = () => {
    const aliases = [...tag.aliases, alias.trim()];
    change.run(() => updateTag(tag.id, { aliases }));
    setAlias('');
  };
  return (
    <div className="x-form">
      <TextField label={t('xr.class.name')} value={name} onChange={setName} />
      <Button
        size="compact"
        disabled={unchanged}
        onClick={() => change.run(() => updateTag(tag.id, { name: name.trim() }))}
      >
        {t('xr.class.rename')}
      </Button>
      <span className="x-field-label">{t('xr.class.aliases')}</span>
      <p className="x-chiplist">
        {tag.aliases.length
          ? tag.aliases.map((a) => <Badge key={a}>{a}</Badge>)
          : t('xr.class.none')}
      </p>
      <TextField label={t('xr.class.alias.field')} value={alias} onChange={setAlias} />
      <Button size="compact" disabled={!alias.trim()} onClick={addAlias}>
        {t('xr.class.alias.add')}
      </Button>
      <Problem error={change.error} />
    </div>
  );
}

function Parents({ tag, tags, onChanged }: PartProps & { tags: readonly TagResponse[] }) {
  const { t } = useI18n();
  const [parent, setParent] = useState('');
  const change = useRunChange(onChanged);
  const options = [
    { value: '', label: t('xr.class.choose') },
    ...tags
      .filter((other) => !tag.parentIds.includes(other.id))
      .map((other) => ({ value: other.id, label: other.name })),
  ];
  const add = () => {
    change.run(() => updateTag(tag.id, { parentIds: [...tag.parentIds, parent] }));
    setParent('');
  };
  const names = tag.parentIds.map((id) => tags.find((other) => other.id === id)?.name ?? id);
  // The server refuses a parent that would make a loop (M51); the only refused parent here.
  const refused = change.fieldErrors['parentIds'] !== undefined;
  return (
    <div className="x-form">
      <span className="x-field-label">{t('xr.class.parents')}</span>
      <p className="x-chiplist">
        {names.length ? names.map((n) => <Badge key={n}>{n}</Badge>) : t('xr.class.top')}
      </p>
      <SelectField
        label={t('xr.class.parent.field')}
        value={parent}
        options={options}
        onChange={setParent}
      />
      <Button size="compact" disabled={!parent} onClick={add}>
        {t('xr.class.parent.add')}
      </Button>
      {refused && (
        <Callout icon={TriangleExclamationPoint} tone="warning">
          {t('xr.class.cycle')}
        </Callout>
      )}
      {!refused && <Problem error={change.error} />}
    </div>
  );
}

interface ActionProps {
  tag: TagResponse;
  data: ClassificationData;
  count: number;
  onChanged(): void;
}

/** Show its questions, merge it into another, or delete it (no question is ever deleted). */
function TagActions({ tag, data, count, onChanged }: ActionProps) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<'merge' | 'delete' | null>(null);
  const change = useRunChange(onChanged);
  const close = () => setDialog(null);
  const show = () => void navigate(`/library/questions?tag=${encodeURIComponent(tag.id)}`);
  return (
    <>
      <div className="x-actions">
        <Button icon={Search} onClick={show}>
          {t('xr.class.show')}
        </Button>
        <Button icon={Combine} onClick={() => setDialog('merge')}>
          {t('xr.class.merge.open')}
        </Button>
        <Button variant="danger" icon={Trash2} onClick={() => setDialog('delete')}>
          {t('xr.class.delete.open')}
        </Button>
      </div>
      <Problem error={change.error} />
      <MergeTagDialog
        tag={tag}
        tags={data.tags}
        open={dialog === 'merge'}
        run={change.run}
        onClose={close}
      />
      <DeleteTagDialog
        tag={tag}
        count={count}
        open={dialog === 'delete'}
        run={change.run}
        onClose={close}
      />
    </>
  );
}

/** One classification: name, aliases, parents, its questions, merge and delete. */
export function TagDetail(props: {
  tag: TagResponse;
  data: ClassificationData;
  onChanged(): void;
}) {
  const { tag, data, onChanged } = props;
  const i18n = useI18n();
  const n = data.counts.get(tag.id) ?? 0;
  const title = fill(i18n.t('xr.class.section'), {
    level: i18n.t(levelKey(tag.kind)),
    count: questionCount(i18n, n),
  });
  return (
    <PageSection title={title}>
      <NameAndAliases tag={tag} onChanged={onChanged} />
      <Parents tag={tag} tags={data.tags} onChanged={onChanged} />
      <TagActions tag={tag} data={data} count={n} onChanged={onChanged} />
      <Callout icon={Sparkles}>{i18n.t('xr.class.ai')}</Callout>
    </PageSection>
  );
}
