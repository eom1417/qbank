import type { ReactNode } from 'react';
import { useSession } from './session.js';

/**
 * A page read with or without an account: signed out it is the page's main region itself; signed
 * in, the shell around it already is (a page has one main region).
 */
export function PageRegion(props: { className?: string; children: ReactNode }) {
  const Region = useSession().state.status === 'signed-in' ? 'div' : 'main';
  return <Region className={props.className}>{props.children}</Region>;
}
