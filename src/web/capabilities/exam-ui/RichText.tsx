import { TextTable } from '../../design-system/index.js';
import { useHighlightView } from './highlight-context.js';
import { parseRichText, segmentsOf, type Piece, type Span } from './rich-text.js';

/** One run of text: each part names its raw offset, marked in `<mark>` when not painted. */
function PieceText({ piece, marks }: { piece: Piece; marks: readonly Span[] }) {
  return segmentsOf(piece, marks).map((part) =>
    part.marked ? (
      <mark key={part.start} className="qb-hl-mark" data-raw={part.start}>
        {part.text}
      </mark>
    ) : (
      <span key={part.start} data-raw={part.start}>
        {part.text}
      </span>
    ),
  );
}

interface RichTextProps {
  /** The highlight field this text is: 'stem', 'case', 'option:A' or 'explanation'. */
  field: string;
  text: string;
  /** Where the shown text starts in the stored one (past a repeated option letter). */
  from?: number;
  /** An option's words: inline, line by line, never a table. */
  inline?: boolean;
}

/**
 * A stored question text laid out (DF-17): paragraphs by line, framed lines as a table, and
 * the learner's highlights, all counted in the stored string (STU-04).
 */
export function RichText({ field, text, from = 0, inline = false }: RichTextProps) {
  const view = useHighlightView();
  const marks = view.native ? [] : view.marksOf(field);
  const blocks = parseRichText(text, { from, tables: !inline });
  const onClick = (event: { preventDefault(): void }) => {
    if (view.tap(field)) event.preventDefault();
  };
  if (inline)
    return (
      <span data-text-key={field} onClick={onClick}>
        {blocks.map((block, at) =>
          block.kind === 'paragraph' ? (
            <span key={block.piece.start}>
              {at > 0 && <br />}
              <PieceText piece={block.piece} marks={marks} />
            </span>
          ) : null,
        )}
      </span>
    );
  return (
    <div className="qb-rich" data-text-key={field} onClick={onClick}>
      {blocks.map((block) =>
        block.kind === 'paragraph' ? (
          <p key={block.piece.start} dir="auto">
            <PieceText piece={block.piece} marks={marks} />
          </p>
        ) : (
          <TextTable
            key={block.header[0]?.start ?? 0}
            header={block.header.map((cell) => (
              <PieceText key={cell.start} piece={cell} marks={marks} />
            ))}
            rows={block.rows.map((row) =>
              row.map((cell) => <PieceText key={cell.start} piece={cell} marks={marks} />),
            )}
          />
        ),
      )}
    </div>
  );
}
