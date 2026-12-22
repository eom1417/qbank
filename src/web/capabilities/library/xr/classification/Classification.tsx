import { useState } from 'react';
import { Button } from '../../../../design-system/components/xr/core/Button.js';
import { EmptyState } from '../../../../design-system/components/xr/core/Data.js';
import { Callout, ProgressUnknown } from '../../../../design-system/components/xr/core/Feedback.js';
import {
  FolderTree,
  Plus,
  Tag as TagIcon,
  TriangleExclamationPoint,
} from '../../../../design-system/components/xr/core/icons.js';
import { Tree } from '../../../../design-system/components/xr/core/Tree.js';
import { PageHeader, Row, Rows } from '../../../../design-system/components/xr/shell/AppShell.js';
import { useI18n } from '../../../../platform/i18n/i18n.js';
import { CreateTagDialog } from './ClassDialogs.js';
import { TagDetail } from './TagDetail.js';
import { treeRows } from './tree-rows.js';
import { useClassification, type ClassificationData } from './use-classification.js';
import { useRunChange } from './use-run-change.js';

interface PaneProps {
  data: ClassificationData;
  current: string | null;
  onSelect(id: string): void;
}

function TreePane({ data, current, onSelect }: PaneProps) {
  const { t } = useI18n();
  const items = treeRows(data.tags).map(({ tag, depth, key }) => ({
    key,
    id: tag.id,
    label: tag.name,
    depth,
    count: data.counts.get(tag.id) ?? 0,
  }));
  return (
    <div>
      <Rows label={t('xr.class.unclassified')}>
        <Row
          icon={TagIcon}
          title={t('xr.class.unclassified')}
          aside={data.unclassified}
          href="/library/questions?collection=unclassified"
        />
      </Rows>
      {items.length === 0 && <EmptyState icon={FolderTree} title={t('xr.class.empty')} />}
      <Tree label={t('xr.class.tree')} items={items} current={current} onSelect={onSelect} />
    </div>
  );
}

/** The tree on the start side, the chosen classification on the end side. */
function ClassSplit({ data, current, onSelect, onChanged }: PaneProps & { onChanged(): void }) {
  const { t } = useI18n();
  const tag = data.tags.find((one) => one.id === current);
  return (
    <div className="x-split x-split--index">
      <TreePane data={data} current={current} onSelect={onSelect} />
      <aside className="x-side">
        {tag && <TagDetail key={tag.id} tag={tag} data={data} onChanged={onChanged} />}
        {!tag && <p className="x-hint">{t('xr.class.hint')}</p>}
      </aside>
    </div>
  );
}

/** Classification manager (S-09): a dynamic tree the owner builds; nothing is built in. */
export function Classification() {
  const { t } = useI18n();
  const { state, reload } = useClassification();
  const [current, setCurrent] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const change = useRunChange(reload);
  const data = state.status === 'ready' ? state.data : null;
  const problem = state.status === 'error' ? state.error : change.error;
  const create = (
    <Button variant="primary" icon={Plus} onClick={() => setCreating(true)}>
      {t('xr.class.new')}
    </Button>
  );
  return (
    <>
      <PageHeader
        title={t('xr.class.title')}
        description={t('xr.class.description')}
        actions={create}
      />
      {!data && !problem && <ProgressUnknown label={t('common.loading')} />}
      {problem && (
        <Callout icon={TriangleExclamationPoint} tone="warning">
          {t(problem)}
        </Callout>
      )}
      {data && (
        <ClassSplit data={data} current={current} onSelect={setCurrent} onChanged={reload} />
      )}
      <CreateTagDialog
        open={creating}
        tags={data?.tags ?? []}
        run={change.run}
        onClose={() => setCreating(false)}
      />
    </>
  );
}
