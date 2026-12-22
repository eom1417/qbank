import { useId, type KeyboardEvent, type ReactNode } from 'react';
import { arrowTarget, focusSibling } from './roving.js';
import './tabs.css';

interface TabItem<T extends string> {
  id: T;
  label: string;
  /** A count after the label (e.g. "Held 5"). */
  count?: number | undefined;
}

interface TabsProps<T extends string> {
  label: string;
  tabs: readonly TabItem<T>[];
  current: T;
  onChange(id: T): void;
  /** The current tab's content. */
  children: ReactNode;
}

/** Sections of one page. Arrow keys move between tabs; the panel follows the selection. */
export function Tabs<T extends string>(props: TabsProps<T>) {
  const base = useId();
  const { tabs, current, onChange } = props;
  const move = (event: KeyboardEvent<HTMLElement>, index: number) => {
    const to = arrowTarget(event, index, tabs.length);
    const next = to === null ? undefined : tabs[to];
    if (!next || to === null) return;
    onChange(next.id);
    focusSibling(event, to);
  };
  return (
    <div className="x-tabs">
      <div role="tablist" aria-label={props.label} className="x-tablist">
        {tabs.map((tab, index) => (
          <button
            key={tab.id}
            id={`${base}-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={tab.id === current}
            tabIndex={tab.id === current ? 0 : -1}
            className="x-tab"
            onClick={() => onChange(tab.id)}
            onKeyDown={(event) => move(event, index)}
          >
            {tab.label}
            {tab.count !== undefined && <span className="x-tab-count x-tnum">{tab.count}</span>}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-labelledby={`${base}-${current}`} className="x-tabpanel">
        {props.children}
      </div>
    </div>
  );
}
