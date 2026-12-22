import { createContext, Fragment, useContext, type ReactNode } from 'react';
import { Maximize2 } from '../core/icons.js';
import { useXrText } from '../i18n/text.js';
import type { Block, Media } from './model.js';
import './content.css';

/**
 * Inline marks inside source text: **bold**, ^{superscript}, _{subscript} and [[isolated]]
 * (a value or term whose direction must not mix with the sentence around it).
 */
const INLINE = /(\[\[[^\]]+\]\]|\*\*[^*]+\*\*|\^\{[^}]+\}|_\{[^}]+\})/g;

/**
 * Text shown exactly as stored, with no inline marks read: a stored question's highlight
 * offsets count characters of that text, so nothing may be added or hidden (STU-04).
 */
export const PlainText = createContext(false);

export function Inline({ text }: { text: string }) {
  const plain = useContext(PlainText);
  if (plain) return text;
  const parts = text.split(INLINE);
  return parts.map((part, index) => {
    const key = `${index}`;
    if (part.startsWith('**')) return <strong key={key}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('^{')) return <sup key={key}>{part.slice(2, -1)}</sup>;
    if (part.startsWith('_{')) return <sub key={key}>{part.slice(2, -1)}</sub>;
    if (part.startsWith('[[')) {
      // Isolated runs may carry their own marks (e.g. a unit with a superscript).
      return (
        <bdi key={key}>
          <Inline text={part.slice(2, -2)} />
        </bdi>
      );
    }
    return <Fragment key={key}>{part}</Fragment>;
  });
}

function Table({ block }: { block: Extract<Block, { kind: 'table' }> }) {
  const t = useXrText();
  const numeric = new Set(block.numeric ?? []);
  const align = (column: number) => (numeric.has(column) ? 'x-num' : undefined);
  return (
    <figure className="x-table-wrap">
      {block.caption && (
        <figcaption className="x-table-caption">
          <Inline text={block.caption} />
        </figcaption>
      )}
      <div
        className="x-table-scroll"
        role="region"
        aria-label={block.caption ?? t('content.table')}
        tabIndex={0}
      >
        <table className="x-table">
          <thead>
            <tr>
              {block.head.map((cell, column) => (
                <th key={`${column}`} scope="col" className={align(column)}>
                  <Inline text={cell} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, line) => (
              <tr key={`${line}`}>
                {row.map((cell, column) => (
                  <td key={`${column}`} className={align(column)}>
                    <Inline text={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

function Figure({ media, label, onOpen }: { media: Media; label: string; onOpen(): void }) {
  const t = useXrText();
  return (
    <figure className="x-figure">
      <button
        type="button"
        className="x-figure-open"
        onClick={onOpen}
        aria-label={`${t('media.open')}: ${label}`}
      >
        <img
          src={media.src}
          alt={media.alt}
          className="x-figure-img"
          loading="lazy"
          decoding="async"
        />
        <span className="x-figure-zoom" aria-hidden="true">
          <Maximize2 className="x-icon x-icon--s" />
        </span>
      </button>
      <figcaption className="x-figure-caption">
        <span className="x-figure-label">{label}</span> <Inline text={media.caption} />
      </figcaption>
    </figure>
  );
}

interface ContentProps {
  blocks: readonly Block[];
  field: string;
  lang: 'en' | 'ar';
  media?: Record<string, Media> | undefined;
  /** Figure numbering ("Figure 2") is shared across the question. */
  figureLabel?: ((mediaId: string) => string) | undefined;
  onOpenMedia?: ((mediaId: string) => void) | undefined;
  inline?: boolean | undefined;
}

function BlockView(props: ContentProps & { block: Block }): ReactNode {
  const { block } = props;
  if (block.kind === 'p')
    return (
      <p className="x-p">
        <Inline text={block.text} />
      </p>
    );
  if (block.kind === 'h')
    return (
      <h4 className="x-h">
        <Inline text={block.text} />
      </h4>
    );
  if (block.kind === 'table') return <Table block={block} />;
  if (block.kind === 'list') {
    const List = block.ordered ? 'ol' : 'ul';
    return (
      <List className="x-list">
        {block.items.map((item, index) => (
          <li key={`${index}`}>
            <Inline text={item} />
          </li>
        ))}
      </List>
    );
  }
  const media = props.media?.[block.mediaId];
  if (!media) return null;
  return (
    <Figure
      media={media}
      label={props.figureLabel?.(block.mediaId) ?? ''}
      onOpen={() => props.onOpenMedia?.(block.mediaId)}
    />
  );
}

/** Source content in its own language and direction; the highlight layer reads `data-x-field`. */
export function Content(props: ContentProps) {
  const { blocks, field, lang } = props;
  return (
    <div
      className={props.inline ? 'x-content x-content--inline' : 'x-content'}
      data-x-field={field}
      lang={lang}
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
    >
      {blocks.map((block, index) => (
        <BlockView key={`${index}`} {...props} block={block} />
      ))}
    </div>
  );
}
