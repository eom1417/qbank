import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { SourceListResponse } from '../../../../contracts/sources.js';
import { ConfirmDialog } from '../../../design-system/components/xr/core/Confirm.js';
import { DataTable, type Column } from '../../../design-system/components/xr/core/Data.js';
import { Badge } from '../../../design-system/components/xr/core/Feedback.js';
import { Ellipsis } from '../../../design-system/components/xr/core/icons.js';
import { SelectField } from '../../../design-system/components/xr/core/Inputs.js';
import { Menu } from '../../../design-system/components/xr/core/Menu.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { deleteOriginal, saveEditionYear } from '../../sources/api.js';
import { Problem } from './Problem.js';

type Book = SourceListResponse['sources'][number];
type T = ReturnType<typeof useI18n>['t'];

const NO_YEAR = 'none';
const bookTitle = (b: Book) => b.fileName.replace(/\.pdf$/i, '');

/** "Original available until 28 Dec", "Original kept" or "Original deleted" (DEC-13, BE-21). */
function retentionLine(book: Book, t: T, date: (iso: string) => string) {
  if (!book.hasOriginal) return t('xr.books.originalDeleted');
  if (!book.originalExpiresAt) return t('xr.books.originalKept');
  return fill(t('xr.books.originalUntil'), { date: date(book.originalExpiresAt) });
}

/** The last dozen years, and the book's own year when it is older. */
function yearOptions(book: Book, t: T) {
  const now = new Date().getFullYear();
  const years = Array.from({ length: 12 }, (_, i) => now - i);
  if (book.editionYear !== null && !years.includes(book.editionYear)) years.push(book.editionYear);
  return [
    { value: NO_YEAR, label: t('xr.books.noYear') },
    ...years.map((y) => ({ value: String(y), label: String(y) })),
  ];
}

function YearCell({ book, onSaved }: { book: Book; onSaved(): void }) {
  const { t } = useI18n();
  const save = useAction(async (year: string) => {
    await saveEditionYear(book.id, year === NO_YEAR ? null : Number(year));
    onSaved();
  });
  return (
    <SelectField
      label={t('xr.books.edition')}
      value={book.editionYear === null ? NO_YEAR : String(book.editionYear)}
      options={yearOptions(book, t)}
      disabled={save.busy}
      error={save.error ? t(save.error) : undefined}
      onChange={(y) => void save.run(y)}
    />
  );
}

/** Recheck and Reread run from the book's import page; deleting the original asks first. */
function BookMenu({ book, onDelete }: { book: Book; onDelete(): void }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const job = () => void navigate(`/imports/${book.latestImport.id}`);
  const items = [
    { id: 'recheck', label: t('xr.books.recheck'), onSelect: job },
    { id: 'reread', label: t('xr.books.reread'), disabled: !book.hasOriginal, onSelect: job },
    {
      id: 'delete',
      label: t('xr.books.deleteOriginal'),
      danger: true,
      disabled: !book.hasOriginal,
      onSelect: onDelete,
    },
  ];
  return (
    <Menu
      icon={Ellipsis}
      label={t('xr.books.menu')}
      closeLabel={t('xr.bank.close')}
      items={items}
    />
  );
}

function DeleteOriginal({
  book,
  onClose,
  onDone,
}: {
  book: Book | null;
  onClose(): void;
  onDone(): void;
}) {
  const { t } = useI18n();
  const remove = useAction(async (id: string) => {
    await deleteOriginal(id);
    onDone();
  });
  return (
    <>
      <Problem error={remove.error} />
      <ConfirmDialog
        open={book !== null}
        title={t('xr.books.deleteTitle')}
        confirm={t('xr.books.deleteConfirm')}
        cancel={t('xr.bank.keep')}
        tone="danger"
        onConfirm={() => book && void remove.run(book.id)}
        onClose={onClose}
      >
        <p>{t('xr.books.deleteBody')}</p>
      </ConfirmDialog>
    </>
  );
}

interface ColumnProps {
  t: T;
  date: (iso: string) => string;
  onDelete: (b: Book) => void;
  onSaved: () => void;
}

function bookColumns({ t, date, onDelete, onSaved }: ColumnProps): Column<Book>[] {
  const retention = (b: Book) => (
    <Badge tone={b.hasOriginal ? 'accent' : 'neutral'}>{retentionLine(b, t, date)}</Badge>
  );
  return [
    { key: 'title', label: t('xr.books.book'), render: (b) => <bdi>{bookTitle(b)}</bdi> },
    {
      key: 'year',
      label: t('xr.books.edition'),
      render: (b) => <YearCell book={b} onSaved={onSaved} />,
    },
    {
      key: 'pages',
      label: t('xr.books.pages'),
      numeric: true,
      secondary: true,
      render: (b) => b.pageCount,
    },
    { key: 'orig', label: t('xr.books.original'), render: retention },
    {
      key: 'menu',
      label: <span className="x-sr">{t('xr.books.actions')}</span>,
      render: (b) => <BookMenu book={b} onDelete={() => onDelete(b)} />,
    },
  ];
}

/** Books of a bank with edition years (editable) and the original-retention line (S-06). */
export function BankBooks({ books, onChange }: { books: readonly Book[]; onChange(): void }) {
  const { t, locale } = useI18n();
  const format = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
  const date = (iso: string) => format.format(new Date(iso));
  const [deleting, setDeleting] = useState<Book | null>(null);
  const shown = books.filter((b) => b.sourceType !== 'answer_key');
  return (
    <>
      <DataTable
        caption={t('xr.lib.books')}
        columns={bookColumns({ t, date, onDelete: setDeleting, onSaved: onChange })}
        rows={shown}
        rowKey={(b) => b.id}
      />
      <DeleteOriginal book={deleting} onClose={() => setDeleting(null)} onDone={onChange} />
    </>
  );
}
