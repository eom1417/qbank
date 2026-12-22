import { useSyncExternalStore } from 'react';

/** The layout class published by the breakpoint tokens (`tokens/xr/responsive.css`). */
export type Layout = 'phone' | 'tablet' | 'desktop' | 'wide';

const LAYOUTS: readonly Layout[] = ['phone', 'tablet', 'desktop', 'wide'];

function read(): Layout {
  const value = getComputedStyle(document.documentElement).getPropertyValue('--x-layout').trim();
  return LAYOUTS.find((l) => l === value) ?? 'desktop';
}

function subscribe(onChange: () => void) {
  const update = () => {
    document.documentElement.dataset['xLayout'] = read();
    onChange();
  };
  update();
  window.addEventListener('resize', update);
  return () => window.removeEventListener('resize', update);
}

/** The current layout; also mirrored on <html data-x-layout> so CSS can select by it. */
export function useLayout(): Layout {
  return useSyncExternalStore(subscribe, read, () => 'desktop');
}

/** True when panels should dock beside the content instead of covering it. */
export const docks = (layout: Layout) => layout === 'desktop' || layout === 'wide';
