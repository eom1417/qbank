import { useState } from 'react';
import { ConfirmDialog } from '../../../design-system/components/xr/core/Confirm.js';
import { DataTable, type Column } from '../../../design-system/components/xr/core/Data.js';
import { Badge } from '../../../design-system/components/xr/core/Feedback.js';
import { Ellipsis } from '../../../design-system/components/xr/core/icons.js';
import { SelectField } from '../../../design-system/components/xr/core/Inputs.js';
import { Menu } from '../../../design-system/components/xr/core/Menu.js';
import { useFormat, useL, type L } from '../../l10n.js';
import { go } from '../../router.js';
import { useDb } from '../../sim/db.js';
import type { Book } from '../../sim/data-library.js';
import { deleteOriginal, setEditionYear } from '../../sim/library-actions.js';

const DAY = 86_400_000;
const YEARS = Array.from({ length: 12 }, (_, i) => String(2026 - i));

/** "Original available until 28 Dec" or "Original deleted" (D2: kept 7 days after import). */
function retentionLine(book: Book, l: L, date: (ms: number) => string) {
  if (book.originalDeleted) return l('Original deleted', 'حُذف الأصل');
  const until = Date.now() + (7 - book.importedDaysAgo) * DAY;
  return l(`Original available until ${date(until)}`, `الأصل متاح حتى ${date(until)}`);
}

function YearCell({ book, owner }: { book: Book; owner: boolean }) {
  const l = useL();
  if (!owner) return <span className="x-tnum">{book.editionYear}</span>;
  const options = YEARS.map((y) => ({ value: y, label: y }));
  return (
    <SelectField
      label={l('Edition', 'الإصدار')}
      value={String(book.editionYear)}
      options={options}
      onChange={(y) => setEditionYear(book.id, Number(y))}
    />
  );
}

function BookMenu({ book, onDelete }: { book: Book; onDelete(): void }) {
  const l = useL();
  const items = [
    {
      id: 'recheck',
      label: l(
        'Recheck: run the checks again on saved text',
        'أعد الفحص: شغّل الفحوص على النص المحفوظ',
      ),
      onSelect: () => go('#/imports/quality'),
    },
    {
      id: 'reread',
      label: l(
        'Reread: read the pages again (needs the original)',
        'أعد القراءة: اقرأ الصفحات مجددًا (يتطلب الأصل)',
      ),
      disabled: book.originalDeleted,
      onSelect: () => go('#/imports/job?id=j-done'),
    },
    {
      id: 'delete',
      label: l('Delete original now…', 'احذف الأصل الآن…'),
      danger: true,
      disabled: book.originalDeleted,
      onSelect: onDelete,
    },
  ];
  return (
    <Menu
      icon={Ellipsis}
      label={l('Book actions', 'إجراءات الكتاب')}
      closeLabel={l('Close', 'إغلاق')}
      items={items}
    />
  );
}

function DeleteOriginal({ book, onClose }: { book: Book | null; onClose(): void }) {
  const l = useL();
  return (
    <ConfirmDialog
      open={book !== null}
      title={l('Delete the original file now?', 'حذف الملف الأصلي الآن؟')}
      confirm={l('Delete original', 'احذف الأصل')}
      cancel={l('Keep it', 'أبقِه')}
      tone="danger"
      onConfirm={() => book && deleteOriginal(book.id)}
      onClose={onClose}
    >
      <p>
        {l(
          'Questions and your study history stay. Rereading pages and comparing with the source will no longer be possible for this book.',
          'تبقى الأسئلة وسجل دراستك. لن يمكن إعادة قراءة الصفحات أو المقارنة بالمصدر لهذا الكتاب.',
        )}
      </p>
    </ConfirmDialog>
  );
}

function bookColumns(
  l: L,
  date: (ms: number) => string,
  owner: boolean,
  onDelete: (b: Book) => void,
) {
  const cols: Column<Book>[] = [
    { key: 'title', label: l('Book', 'الكتاب'), render: (b) => <bdi>{b.title}</bdi> },
    {
      key: 'year',
      label: l('Edition', 'الإصدار'),
      render: (b) => <YearCell book={b} owner={owner} />,
    },
    {
      key: 'pages',
      label: l('Pages', 'الصفحات'),
      numeric: true,
      secondary: true,
      render: (b) => b.pages,
    },
  ];
  if (!owner) return cols;
  const retention = (b: Book) => (
    <Badge tone={b.originalDeleted ? 'neutral' : 'accent'}>{retentionLine(b, l, date)}</Badge>
  );
  return [
    ...cols,
    { key: 'orig', label: l('Original file', 'الملف الأصلي'), render: retention },
    {
      key: 'menu',
      label: <span className="x-sr">{l('Actions', 'إجراءات')}</span>,
      render: (b: Book) => <BookMenu book={b} onDelete={() => onDelete(b)} />,
    },
  ];
}

/** Books of a bank with edition years (editable) and the original-retention line. */
export function BankBooks({ bankId, owner }: { bankId: string; owner: boolean }) {
  const l = useL();
  const f = useFormat();
  const books = useDb().books.filter((b) => b.bankId === bankId);
  const [deleting, setDeleting] = useState<Book | null>(null);
  return (
    <>
      <DataTable
        caption={l('Books', 'الكتب')}
        columns={bookColumns(l, f.date, owner, setDeleting)}
        rows={books}
        rowKey={(b) => b.id}
      />
      <DeleteOriginal book={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}
