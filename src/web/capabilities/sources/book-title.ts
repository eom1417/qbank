/** A book as people name it: its file's name without the ending. */
export const bookTitle = (fileName: string) => fileName.replace(/\.pdf$/i, '');

/** The title with its edition year, when it has one: "Medicine review (2025)". */
export const bookWithYear = (book: { fileName: string; editionYear: number | null }) =>
  book.editionYear === null
    ? bookTitle(book.fileName)
    : `${bookTitle(book.fileName)} (${book.editionYear})`;
