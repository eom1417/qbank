import { useState, type ReactNode } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { ConfirmDialog } from '../../../design-system/components/xr/core/Confirm.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { Ellipsis, Info, Play } from '../../../design-system/components/xr/core/icons.js';
import { Menu } from '../../../design-system/components/xr/core/Menu.js';
import { Tabs } from '../../../design-system/components/xr/core/Tabs.js';
import { PageHeader } from '../../../design-system/components/xr/shell/AppShell.js';
import { arQuestions, enQuestions } from '../../count-words.js';
import { useL, type L } from '../../l10n.js';
import { go } from '../../router.js';
import { startSession } from '../../sim/actions.js';
import { NO_FILTER } from '../../sim/browse.js';
import { useDb, type Db } from '../../sim/db.js';
import type { Bank } from '../../sim/data-library.js';
import { bankCounts, bankQuestions, deleteBank, setArchived } from '../../sim/library-actions.js';
import { StateScreen } from '../StateScreen.js';
import { BankActivity, BankClassification, BankSharing } from './BankTabs.js';
import { BankBooks } from './BankBooks.js';
import { RenameBank } from './RenameBank.js';
import { QuestionTable } from './QuestionTable.js';

type Tab = 'books' | 'questions' | 'classification' | 'sharing' | 'activity';

function Overflow({
  bank,
  onRename,
  onDelete,
  onNotice,
}: {
  bank: Bank;
  onRename(): void;
  onDelete(): void;
  onNotice(text: string): void;
}) {
  const l = useL();
  const items = [
    { id: 'rename', label: l('Rename…', 'أعد التسمية…'), onSelect: onRename },
    {
      id: 'export',
      label: l('Export questions', 'صدّر الأسئلة'),
      onSelect: () =>
        onNotice(
          l(
            'Export prepared (simulated). In the real app a file downloads.',
            'جُهّز التصدير (محاكاة). في التطبيق الحقيقي يُنزَّل ملف.',
          ),
        ),
    },
    { id: 'share', label: l('Share…', 'شارك…'), onSelect: () => go('#/library/sharing') },
    {
      id: 'archive',
      label: bank.archived ? l('Restore from archive', 'استعد من الأرشيف') : l('Archive', 'أرشف'),
      onSelect: () => setArchived(bank.id, !bank.archived),
    },
    { id: 'delete', label: l('Delete bank…', 'احذف البنك…'), danger: true, onSelect: onDelete },
  ];
  return (
    <Menu
      icon={Ellipsis}
      label={l('More', 'المزيد')}
      closeLabel={l('Close', 'إغلاق')}
      items={items}
    />
  );
}

function studyBank(d: Db, bank: Bank) {
  const ids = bankQuestions(d, bank.id).map((c) => c.id);
  const config = { mode: 'tutor' as const, timing: 'none' as const, count: ids.length };
  go(`#/session?id=${startSession({ kind: 'study', title: bank.name, config, questionIds: ids })}`);
}

function DeleteBank({ bank, open, onClose }: { bank: Bank; open: boolean; onClose(): void }) {
  const l = useL();
  const c = bankCounts(useDb(), bank.id);
  const remove = () => {
    deleteBank(bank.id);
    go('#/library');
  };
  return (
    <ConfirmDialog
      open={open}
      title={l(`Delete “${bank.name}”?`, `حذف «${bank.name}»؟`)}
      confirm={l('Delete bank', 'احذف البنك')}
      cancel={l('Keep it', 'أبقِه')}
      tone="danger"
      onConfirm={remove}
      onClose={onClose}
    >
      <p>
        {l(
          `This removes ${enQuestions(c.ready)} and ${c.books} books from your library. Finished results keep their frozen copy. People you invited lose access now.`,
          `يزيل هذا ${arQuestions(c.ready)} و${c.books} كتب من مكتبتك. تحتفظ النتائج المنتهية بنسختها المجمدة. يفقد المدعوون الوصول الآن.`,
        )}
      </p>
    </ConfirmDialog>
  );
}

function tabsFor(l: L, c: ReturnType<typeof bankCounts>, owner: boolean) {
  const shared = [
    { id: 'books' as const, label: l('Books', 'الكتب'), count: c.books },
    { id: 'questions' as const, label: l('Questions', 'الأسئلة'), count: c.ready },
  ];
  if (!owner) return shared;
  return [
    ...shared,
    { id: 'classification' as const, label: l('Classification', 'التصنيف') },
    { id: 'sharing' as const, label: l('Sharing', 'المشاركة') },
    { id: 'activity' as const, label: l('Activity', 'النشاط') },
  ];
}

function panelFor(tab: Tab, bank: Bank, owner: boolean): ReactNode {
  if (tab === 'books') return <BankBooks bankId={bank.id} owner={owner} />;
  if (tab === 'questions') return <QuestionTable initial={NO_FILTER} bankId={bank.id} />;
  if (tab === 'classification') return <BankClassification bankId={bank.id} />;
  if (tab === 'sharing') return <BankSharing bankId={bank.id} />;
  return <BankActivity bankId={bank.id} />;
}

function metaOf(bank: Bank, c: ReturnType<typeof bankCounts>, l: L) {
  return bank.sharedBy
    ? l(`Shared by ${bank.sharedBy} · read-only`, `مشارك من ${bank.sharedBy} · للقراءة فقط`)
    : l(
        `${c.books} books · ${c.ready} ready · ${c.held} held`,
        `${c.books} كتب · ${c.ready} جاهزة · ${c.held} معلقة`,
      );
}

function BankPage({ bank, owner }: { bank: Bank; owner: boolean }) {
  const l = useL();
  const d = useDb();
  const c = bankCounts(d, bank.id);
  const [tab, setTab] = useState<Tab>('books');
  const [dialog, setDialog] = useState<'rename' | 'delete' | null>(null);
  const close = () => setDialog(null);
  const [notice, setNotice] = useState<string | null>(null);
  const actions = (
    <>
      {owner && (
        <Overflow
          bank={bank}
          onRename={() => setDialog('rename')}
          onDelete={() => setDialog('delete')}
          onNotice={setNotice}
        />
      )}
      <Button
        variant="primary"
        icon={Play}
        disabled={c.ready === 0}
        onClick={() => studyBank(d, bank)}
      >
        {l('Study this bank', 'ادرس هذا البنك')}
      </Button>
    </>
  );
  const meta = metaOf(bank, c, l);
  return (
    <>
      <PageHeader title={bank.name} description={meta} actions={actions} />
      {notice && <Callout icon={Info}>{notice}</Callout>}
      <Tabs
        label={bank.name}
        tabs={tabsFor(l, c, owner)}
        current={tab}
        onChange={(next) => setTab(next)}
      >
        {panelFor(tab, bank, owner)}
      </Tabs>
      <RenameBank bank={bank} open={dialog === 'rename'} onClose={close} />
      <DeleteBank bank={bank} open={dialog === 'delete'} onClose={close} />
    </>
  );
}

/** Bank detail (S-06): books, questions, classification, sharing and activity. */
export function BankScreen({ params }: { params: URLSearchParams }) {
  const d = useDb();
  const bank = d.banks.find((b) => b.id === params.get('id'));
  const visible = bank && (d.role === 'owner' || bank.sharedBy);
  if (!bank || !visible) return <StateScreen kind={bank ? 'access-ended' : 'not-found'} />;
  return <BankPage key={bank.id} bank={bank} owner={d.role === 'owner' && !bank.sharedBy} />;
}
