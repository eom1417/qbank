import { useQuery } from '../../platform/api/use-query.js';
import { fetchHealth } from './api.js';

/** The install's health once the server answers with it (M17.3), null before or on failure. */
export function useHealth() {
  const { state } = useQuery(fetchHealth);
  return state.status === 'ready' ? state.data : null;
}
