import type { CSSProperties } from 'react';
import './tree.css';

interface TreeItem {
  /** Unique per row (an item with two parents appears twice). */
  key: string;
  id: string;
  label: string;
  depth: number;
  count?: number | undefined;
}

interface TreeProps {
  label: string;
  items: readonly TreeItem[];
  current: string | null;
  onSelect(id: string): void;
}

/** An indented, selectable outline (classification): one level of indent per depth. */
export function Tree({ label, items, current, onSelect }: TreeProps) {
  return (
    <ul className="x-tree" aria-label={label}>
      {items.map((item) => (
        <li
          key={item.key}
          className="x-tree-row"
          style={{ '--x-depth': item.depth } as CSSProperties}
        >
          <button
            type="button"
            className="x-tree-item"
            aria-current={item.id === current || undefined}
            onClick={() => onSelect(item.id)}
          >
            <bdi className="x-tree-label">{item.label}</bdi>
            {item.count !== undefined && <span className="x-tree-count x-tnum">{item.count}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}
