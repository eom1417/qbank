import type { ReactNode } from 'react';
import { cx } from '../core/cx.js';
import type { LucideIcon } from '../core/icons.js';
import { useLayout } from '../core/use-layout.js';
import './shell.css';
import './page.css';
import './screens.css';

export interface ShellNavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  href: string;
}

interface AppShellProps {
  /** Product name shown at the top of the side navigation. */
  brand: string;
  navLabel: string;
  items: readonly ShellNavItem[];
  current: string;
  /** Account and appearance: contextual, at the foot of the navigation (OD-7). */
  utility?: ReactNode;
  children: ReactNode;
}

type NavLinksProps = Pick<AppShellProps, 'items' | 'current'> & { compact: boolean };

function NavLinks({ items, current, compact }: NavLinksProps) {
  return (
    <ul className="x-shell-links">
      {items.map(({ id, label, icon: Glyph, href }) => (
        <li key={id}>
          <a
            aria-current={id === current ? 'page' : undefined}
            className={cx('x-shell-link', compact && 'x-shell-link--compact')}
            href={href}
          >
            <Glyph className="x-icon" aria-hidden="true" />
            <span className="x-shell-link-label">{label}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

/**
 * The five destinations: a side navigation on desktop, a labelled rail on tablet and a bottom
 * tab bar on phone. The page content scrolls on its own; the navigation never moves.
 */
export function AppShell(props: AppShellProps) {
  const layout = useLayout();
  const phone = layout === 'phone';
  const rail = layout === 'tablet';
  return (
    <div className="x-shell" data-shell={phone ? 'tabs' : rail ? 'rail' : 'side'}>
      <nav className="x-shell-nav" aria-label={props.navLabel}>
        {!phone && <p className="x-shell-brand">{rail ? props.brand.slice(0, 1) : props.brand}</p>}
        <NavLinks items={props.items} current={props.current} compact={phone || rail} />
        {!phone && props.utility && <div className="x-shell-utility">{props.utility}</div>}
      </nav>
      <main className="x-shell-main">
        {phone && props.utility && <div className="x-shell-top">{props.utility}</div>}
        {props.children}
      </main>
    </div>
  );
}

/** Page title, one line of context and at most a couple of page actions. */
export function PageHeader(props: {
  title: string;
  description?: string | undefined;
  actions?: ReactNode;
}) {
  return (
    <header className="x-page-head">
      <div className="x-page-titles">
        <h1 className="x-page-title">{props.title}</h1>
        {props.description && <p className="x-page-desc">{props.description}</p>}
      </div>
      {props.actions && <div className="x-page-actions">{props.actions}</div>}
    </header>
  );
}

/** A titled region of a page: a heading and a hairline, never a card. */
export function PageSection(props: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="x-section">
      <header className="x-section-head">
        <h2 className="x-section-title">{props.title}</h2>
        {props.actions}
      </header>
      {props.children}
    </section>
  );
}

export interface RowProps {
  title: ReactNode;
  meta?: ReactNode;
  /** Trailing status or numbers, aligned in a column. */
  aside?: ReactNode;
  icon?: LucideIcon;
  href?: string;
}

/** One line of a list: icon, title with a meta line, trailing column. A link when it has an href. */
export function Row({ title, meta, aside, icon: Glyph, href }: RowProps) {
  const body = (
    <>
      {Glyph && <Glyph className="x-icon x-row-icon" aria-hidden="true" />}
      <span className="x-row-text">
        <span className="x-row-title">{title}</span>
        {meta && <span className="x-row-meta">{meta}</span>}
      </span>
      {aside && <span className="x-row-aside">{aside}</span>}
    </>
  );
  return (
    <li className="x-row">
      {href ? (
        <a className="x-row-inner x-row-link" href={href}>
          {body}
        </a>
      ) : (
        <div className="x-row-inner">{body}</div>
      )}
    </li>
  );
}

export function Rows({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ul className="x-rows" aria-label={label}>
      {children}
    </ul>
  );
}

/** A titled section of rows, or nothing when it has none (Home's "Needs you"). */
export function RowsSection({
  title,
  items,
}: {
  title: string;
  items: (RowProps & { key: string })[];
}) {
  if (items.length === 0) return null;
  return (
    <PageSection title={title}>
      <Rows label={title}>
        {items.map(({ key, ...row }) => (
          <Row key={key} {...row} />
        ))}
      </Rows>
    </PageSection>
  );
}
