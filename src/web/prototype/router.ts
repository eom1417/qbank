import { useSyncExternalStore } from 'react';

export interface Route {
  path: string;
  params: URLSearchParams;
}

const read = () => window.location.hash.slice(1) || '/';

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

/** Hash routing keeps the prototype a static bundle that any preview server can serve. */
export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, read, () => '/');
  const [path = '/', query = ''] = hash.split('?');
  return { path, params: new URLSearchParams(query) };
}

export const go = (href: string) => {
  window.location.hash = href.startsWith('#') ? href.slice(1) : href;
};
