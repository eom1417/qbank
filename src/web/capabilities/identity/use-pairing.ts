import { useCallback, useState } from 'react';
import { PairingCodeResponse } from '../../../contracts/identity.js';
import { apiRequest } from '../../platform/api/client.js';
import { useQuery } from '../../platform/api/use-query.js';
import { useAction } from '../../platform/forms/use-submit.js';
import { pairingLink } from './pairing-link.js';

const fetchPairing = () => apiRequest('GET', '/api/local/pairing', PairingCodeResponse);

/**
 * This install's pairing link (local mode only, DEC-31), copying it, and signing every other
 * device out, which also makes a new link.
 */
export function usePairing() {
  const { state, reload } = useQuery(fetchPairing);
  const [copied, setCopied] = useState(false);
  const signOutOthers = useAction(async () => {
    await apiRequest('POST', '/api/local/devices/sign-out-others', PairingCodeResponse);
    setCopied(false);
    reload();
  });
  const pairing = state.status === 'ready' ? pairingLink(window.location, state.data) : null;
  const link = pairing?.link ?? '';
  const copy = useCallback(
    () => void navigator.clipboard.writeText(link).then(() => setCopied(true)),
    [link],
  );
  return { pairing, copied, copy, signOutOthers };
}
