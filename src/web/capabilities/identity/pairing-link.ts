import type { PairingCodeResponse } from '../../../contracts/identity.js';

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * The link that opens this local QBank on another device (DEC-31). A phone cannot open
 * "localhost": from this computer the link uses the network address when QBank shares it
 * (`--lan`); otherwise it is the address this browser already uses, and it is not reachable.
 */
export function pairingLink(
  here: { hostname: string; origin: string },
  pairing: Pick<PairingCodeResponse, 'code' | 'lanOrigin'>,
) {
  const local = LOOPBACK.has(here.hostname);
  const origin = local && pairing.lanOrigin ? pairing.lanOrigin : here.origin;
  const reachable = !local || Boolean(pairing.lanOrigin);
  return { link: `${origin}/#pair=${pairing.code}`, reachable };
}
