import { useSearchParams } from 'react-router';

/**
 * The page tab kept in the address (`?tab=`), so a reload or a shared link opens the same tab.
 * An absent or unknown value is the first tab.
 */
export function useTabParam<T extends string>(tabs: readonly T[]): [T, (next: T) => void] {
  const [params, setParams] = useSearchParams();
  const asked = params.get('tab');
  const tab = tabs.find((id) => id === asked) ?? (tabs[0] as T);
  return [tab, (next) => setParams({ tab: next })];
}
