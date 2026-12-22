import { useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import {
  FolderTree,
  Plus,
  Tag as TagIcon,
} from '../../../design-system/components/xr/core/icons.js';
import { Tree } from '../../../design-system/components/xr/core/Tree.js';
import { PageHeader, Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { useL } from '../../l10n.js';
import { useDb, type Db } from '../../sim/db.js';
import type { Tag } from '../../sim/data-library.js';
import { questionsWithTag } from '../../sim/library-actions.js';
import { CreateTagDialog } from './ClassDialogs.js';
import { TagDetail } from './TagDetail.js';

/** Tree rows: each classification under every parent it has (multi-parent shows twice). */
function treeRows(
  d: Db,
  parent: string | null,
  depth: number,
): { tag: Tag; depth: number; key: string }[] {
  const children = d.tags.filter((t) =>
    parent === null ? t.parents.length === 0 : t.parents.includes(parent),
  );
  return children.flatMap((t) => [
    { tag: t, depth, key: `${parent ?? 'root'}-${t.id}` },
    ...treeRows(d, t.id, depth + 1),
  ]);
}

function TreePane({ current, onSelect }: { current: string | null; onSelect(id: string): void }) {
  const l = useL();
  const d = useDb();
  const unclassified = Object.values(d.assignments).filter((t) => t.length === 0).length;
  const items = treeRows(d, null, 0).map(({ tag, depth, key }) => ({
    key,
    id: tag.id,
    label: tag.name,
    depth,
    count: questionsWithTag(d, tag.id).length,
  }));
  return (
    <div>
      <Rows label={l('Unclassified', 'غير مصنفة')}>
        <Row
          icon={TagIcon}
          title={l('Unclassified', 'غير مصنفة')}
          aside={unclassified}
          href="#/library/questions?collection=unclassified"
        />
      </Rows>
      {items.length === 0 && (
        <EmptyState
          icon={FolderTree}
          title={l('Create your first system or category', 'أنشئ أول جهاز أو فئة')}
        />
      )}
      <Tree
        label={l('Classification tree', 'شجرة التصنيف')}
        items={items}
        current={current}
        onSelect={onSelect}
      />
    </div>
  );
}

/** Classification manager (S-09): a dynamic tree the owner builds; nothing is built in. */
export function Classification() {
  const l = useL();
  const d = useDb();
  const [current, setCurrent] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const tag = d.tags.find((t) => t.id === current) ?? null;
  const create = (
    <Button variant="primary" icon={Plus} onClick={() => setCreating(true)}>
      {l('New classification', 'تصنيف جديد')}
    </Button>
  );
  const hint = l('Choose a classification to see and edit it.', 'اختر تصنيفًا لعرضه وتحريره.');
  const description = l(
    'Subjects, categories and subtopics you define. Deleting one never deletes questions.',
    'مواد وفئات ومواضيع تحددها أنت. الحذف لا يحذف أي سؤال.',
  );
  return (
    <>
      <PageHeader
        title={l('Classification', 'التصنيف')}
        description={description}
        actions={create}
      />
      <div className="proto-split proto-split--index">
        <TreePane current={current} onSelect={setCurrent} />
        <aside className="proto-side">
          {tag && <TagDetail key={tag.id} tag={tag} onGone={() => setCurrent(null)} />}
          {!tag && <p className="proto-hint">{hint}</p>}
        </aside>
      </div>
      <CreateTagDialog open={creating} onClose={() => setCreating(false)} />
    </>
  );
}
