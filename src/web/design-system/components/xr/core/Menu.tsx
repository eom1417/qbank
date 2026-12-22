import { useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { IconButton } from './Button.js';
import { cx } from './cx.js';
import { Dialog } from './Dialog.js';
import type { LucideIcon } from './icons.js';
import { useLayout } from './use-layout.js';
import './overlay.css';

export interface MenuItem {
  id: string;
  label: string;
  icon?: LucideIcon | undefined;
  shortcut?: string | undefined;
  danger?: boolean | undefined;
  disabled?: boolean | undefined;
  onSelect(): void;
}

interface MenuProps {
  icon: LucideIcon;
  label: string;
  closeLabel: string;
  items: readonly MenuItem[];
  size?: 'default' | 'study';
}

function focusStep(menu: HTMLElement | null, event: KeyboardEvent) {
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (!menu || step === undefined) return;
  event.preventDefault();
  const items = [...menu.querySelectorAll<HTMLButtonElement>('.x-menu-item:not(:disabled)')];
  const at = items.indexOf(document.activeElement as HTMLButtonElement);
  items[(at + step + items.length) % items.length]?.focus();
}

function Items({ items, onDone }: { items: readonly MenuItem[]; onDone(): void }) {
  return items.map((item) => (
    <button
      key={item.id}
      type="button"
      role="menuitem"
      disabled={item.disabled}
      className={cx('x-menu-item', item.danger && 'x-menu-item--danger')}
      onClick={() => {
        onDone();
        item.onSelect();
      }}
    >
      {item.icon && <item.icon className="x-icon" aria-hidden="true" />}
      <span className="x-menu-label">{item.label}</span>
      {item.shortcut && <kbd className="x-menu-key">{item.shortcut}</kbd>}
    </button>
  ));
}

/** An overflow menu: an anchored list on pointer devices, a bottom sheet on phones. */
/** Focus the first item and close on a press outside, while an anchored menu is open. */
function useAnchoredMenu(
  active: boolean,
  box: RefObject<HTMLDivElement | null>,
  list: RefObject<HTMLDivElement | null>,
  onAway: () => void,
) {
  const away = useRef(onAway);
  useEffect(() => {
    away.current = onAway;
  });
  useEffect(() => {
    if (!active) return;
    list.current?.querySelector<HTMLElement>('.x-menu-item')?.focus();
    const press = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) away.current();
    };
    document.addEventListener('pointerdown', press);
    return () => document.removeEventListener('pointerdown', press);
  }, [active, box, list]);
}

export function Menu({ icon, label, closeLabel, items, size = 'default' }: MenuProps) {
  const [open, setOpen] = useState(false);
  const layout = useLayout();
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useAnchoredMenu(open && layout !== 'phone', box, list, () => setOpen(false));
  const close = () => setOpen(false);
  const trigger = (
    <IconButton
      icon={icon}
      label={label}
      size={size}
      aria-haspopup="menu"
      aria-expanded={open}
      aria-controls={id}
      onClick={() => setOpen(!open)}
    />
  );
  if (layout === 'phone')
    return (
      <>
        {trigger}
        <Dialog open={open} onClose={close} title={label} closeLabel={closeLabel} variant="sheet">
          <div role="menu" id={id} className="x-menu x-menu--sheet">
            <Items items={items} onDone={close} />
          </div>
        </Dialog>
      </>
    );
  return (
    <div className="x-menu-anchor" ref={box}>
      {trigger}
      {open && (
        <div
          role="menu"
          id={id}
          ref={list}
          className="x-menu"
          onKeyDown={(event) => (event.key === 'Escape' ? close() : focusStep(list.current, event))}
        >
          <Items items={items} onDone={close} />
        </div>
      )}
    </div>
  );
}
