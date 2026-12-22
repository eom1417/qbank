import { useI18n } from '../../../platform/i18n/i18n.js';
import { useCallback, useState } from 'react';
import type { ChapterResponse } from '../../../../contracts/library.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { ConfirmDialog } from '../../../design-system/components/xr/core/Confirm.js';
import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import { Ellipsis, FolderTree, Plus } from '../../../design-system/components/xr/core/icons.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { Menu } from '../../../design-system/components/xr/core/Menu.js';
import { PageSection, Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { fill } from '../../../platform/i18n/fill.js';
import { addChapter, addTopic, deleteNamed, fetchTaxonomy, renameNamed } from '../taxonomy-api.js';
import { Problem } from './Problem.js';

type Kind = 'chapters' | 'topics';
interface Named {
  kind: Kind;
  id: string;
  name: string;
}

/** The one open dialog: a new chapter, a new topic in a chapter, a rename or a delete. */
type Ask =
  | { do: 'add-chapter' }
  | { do: 'add-topic'; chapter: ChapterResponse }
  | { do: 'rename'; item: Named }
  | { do: 'delete'; item: Named };

function NameDialog(props: { ask: Ask; onSave(name: string): void; onClose(): void }) {
  const { t } = useI18n();
  const { ask } = props;
  const [name, setName] = useState(ask.do === 'rename' ? ask.item.name : '');
  const title =
    ask.do === 'add-topic'
      ? fill(t('xr.g5.tax.addTopicTo'), { chapter: ask.chapter.name })
      : t(ask.do === 'rename' ? 'xr.g5.tax.rename' : 'xr.g5.tax.addChapter');
  return (
    <ConfirmDialog
      open
      title={title}
      confirm={t(ask.do === 'rename' ? 'xr.g5.tax.save' : 'xr.g5.tax.add')}
      cancel={t('xr.lib.cancel')}
      disabled={!name.trim()}
      onConfirm={() => props.onSave(name.trim())}
      onClose={props.onClose}
    >
      <TextField label={t('xr.lib.name')} value={name} onChange={setName} />
    </ConfirmDialog>
  );
}

function DeleteDialog(props: { item: Named; onDelete(): void; onClose(): void }) {
  const { t } = useI18n();
  const { item } = props;
  return (
    <ConfirmDialog
      open
      title={fill(t('xr.g5.tax.deleteTitle'), { name: item.name })}
      confirm={t('xr.g5.tax.delete')}
      cancel={t('xr.lib.cancel')}
      tone="danger"
      onConfirm={props.onDelete}
      onClose={props.onClose}
    >
      <p>{t(item.kind === 'chapters' ? 'xr.g5.tax.deleteChapter' : 'xr.g5.tax.deleteTopic')}</p>
    </ConfirmDialog>
  );
}

/** What the open dialog saves; each change is the server's, then the list is read again. */
function save(ask: Ask, bankId: string, name: string): Promise<unknown> {
  if (ask.do === 'add-chapter') return addChapter(bankId, name);
  if (ask.do === 'add-topic') return addTopic(ask.chapter.id, name);
  if (ask.do === 'rename') return renameNamed(ask.item.kind, ask.item.id, name);
  return deleteNamed(ask.item.kind, ask.item.id);
}

function ItemMenu(props: { item: Named; onAsk(ask: Ask): void; chapter?: ChapterResponse }) {
  const { t } = useI18n();
  const { item, chapter, onAsk } = props;
  const items = [
    { id: 'rename', label: t('xr.g5.tax.rename'), onSelect: () => onAsk({ do: 'rename', item }) },
    ...(chapter
      ? [
          {
            id: 'topic',
            label: t('xr.g5.tax.addTopic'),
            onSelect: () => onAsk({ do: 'add-topic', chapter }),
          },
        ]
      : []),
    {
      id: 'delete',
      label: t('xr.g5.tax.delete'),
      danger: true,
      onSelect: () => onAsk({ do: 'delete', item }),
    },
  ];
  const label = fill(t('xr.g5.tax.more'), { name: item.name });
  return <Menu icon={Ellipsis} label={label} closeLabel={t('xr.bank.close')} items={items} />;
}

function ChapterRows({ chapter, onAsk }: { chapter: ChapterResponse; onAsk(ask: Ask): void }) {
  const { t } = useI18n();
  const item: Named = { kind: 'chapters', id: chapter.id, name: chapter.name };
  return (
    <>
      <Row
        icon={FolderTree}
        title={<bdi>{chapter.name}</bdi>}
        meta={fill(t('xr.g5.tax.topics'), { n: chapter.topics.length })}
        aside={<ItemMenu item={item} chapter={chapter} onAsk={onAsk} />}
      />
      {chapter.topics.map((topic) => (
        <Row
          key={topic.id}
          title={<bdi>{`${chapter.name} › ${topic.name}`}</bdi>}
          aside={<ItemMenu item={{ kind: 'topics', ...topic }} onAsk={onAsk} />}
        />
      ))}
    </>
  );
}

/** The bank's chapters and topics (FR-03-003): added, renamed and deleted here. */
export function BankChapters({ bankId }: { bankId: string }) {
  const { t } = useI18n();
  const { state, reload } = useQuery(useCallback(() => fetchTaxonomy(bankId), [bankId]));
  const [ask, setAsk] = useState<Ask | null>(null);
  const change = useAction(async (run: () => Promise<unknown>) => {
    await run();
    reload();
  });
  const close = () => setAsk(null);
  const apply = (open: Ask, name: string) => void change.run(() => save(open, bankId, name));
  const chapters = state.status === 'ready' ? state.data.chapters : [];
  const add = (
    <Button size="compact" icon={Plus} onClick={() => setAsk({ do: 'add-chapter' })}>
      {t('xr.g5.tax.addChapter')}
    </Button>
  );
  return (
    <PageSection title={t('xr.g5.tax.title')} actions={add}>
      <p className="x-hint">{t('xr.g5.tax.what')}</p>
      <Problem error={state.status === 'error' ? state.error : change.error} />
      {state.status === 'ready' && chapters.length === 0 && (
        <EmptyState icon={FolderTree} title={t('xr.g5.tax.empty')} />
      )}
      <Rows label={t('xr.g5.tax.title')}>
        {chapters.map((c) => (
          <ChapterRows key={c.id} chapter={c} onAsk={setAsk} />
        ))}
      </Rows>
      {ask?.do === 'delete' && (
        <DeleteDialog item={ask.item} onDelete={() => apply(ask, '')} onClose={close} />
      )}
      {ask && ask.do !== 'delete' && (
        <NameDialog ask={ask} onSave={(name) => apply(ask, name)} onClose={close} />
      )}
    </PageSection>
  );
}
