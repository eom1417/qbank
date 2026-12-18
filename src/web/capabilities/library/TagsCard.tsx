import { useState } from 'react';
import type { TagResponse } from '../../../contracts/library.js';
import { Alert, Badge, Button, Card, MutedText, Title } from '../../design-system/index.js';
import { useQuery } from '../../platform/api/use-query.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { createTag, deleteNamed, fetchTags, renameNamed } from './taxonomy-api.js';
import { AddNameForm, NamedItemRow } from './NamedItems.js';
import { TagEditor } from './TagEditor.js';

// The account's classifications and tags (FR-11-004, M51) as a tree: each one under what it sits
// under (a subtopic under two categories shows under both), the rest not grouped.

type Tags = readonly TagResponse[];

const childrenOf = (tags: Tags, id: string) => tags.filter((tag) => tag.parentIds.includes(id));

interface NodeProps {
  tag: TagResponse;
  tags: Tags;
  path: readonly string[];
  reload(): void;
}

function TagNode({ tag, tags, path, reload }: NodeProps) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const after = (action: Promise<unknown>) => action.then(reload);
  const children = path.includes(tag.id) ? [] : childrenOf(tags, tag.id);
  return (
    <li className="qb-list__item">
      <NamedItemRow
        name={tag.name}
        onRename={(name) => after(renameNamed('tags', tag.id, name))}
        onDelete={() => after(deleteNamed('tags', tag.id))}
      />
      {tag.kind && <Badge>{t(`classes.level.${tag.kind}`)}</Badge>}
      <Button variant="ghost" onClick={() => setEditing(!editing)}>
        {t(editing ? 'classes.close' : 'classes.edit')}
      </Button>
      {editing && <TagEditor tag={tag} tags={tags} onDone={async () => reload()} />}
      {children.length > 0 && (
        <ul className="qb-list">
          {children.map((child) => (
            <TagNode
              key={child.id}
              tag={child}
              tags={tags}
              path={[...path, tag.id]}
              reload={reload}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

function TagTree({ tags, reload }: { tags: Tags; reload(): void }) {
  const { t } = useI18n();
  const known = new Set(tags.map((tag) => tag.id));
  const roots = tags.filter((tag) => !tag.parentIds.some((id) => known.has(id)));
  const grouped = roots.filter((tag) => tag.kind || childrenOf(tags, tag.id).length > 0);
  const loose = roots.filter((tag) => !grouped.includes(tag));
  const list = (items: Tags) => (
    <ul className="qb-list">
      {items.map((tag) => (
        <TagNode key={tag.id} tag={tag} tags={tags} path={[]} reload={reload} />
      ))}
    </ul>
  );
  return (
    <>
      {grouped.length > 0 && list(grouped)}
      {loose.length > 0 && (
        <>
          <MutedText>{t('classes.ungrouped')}</MutedText>
          {list(loose)}
        </>
      )}
    </>
  );
}

export function TagsCard() {
  const { t } = useI18n();
  const { state, reload } = useQuery(fetchTags);
  return (
    <Card>
      <Title>{t('tags.title')}</Title>
      <MutedText>{t('tags.intro')}</MutedText>
      {state.status === 'error' && <Alert tone="error">{t(state.error)}</Alert>}
      {state.status === 'ready' && state.data.tags.length === 0 && (
        <MutedText>{t('tags.empty')}</MutedText>
      )}
      {state.status === 'ready' && <TagTree tags={state.data.tags} reload={reload} />}
      <AddNameForm
        label={t('tags.name')}
        submitLabel={t('tags.add')}
        onAdd={(name) => createTag({ name }).then(reload)}
      />
    </Card>
  );
}
