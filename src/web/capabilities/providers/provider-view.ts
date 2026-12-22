import type { InstanceConfig, ProviderView } from '../../../contracts/providers.js';
import { cliOf } from './cli-login.js';

/** Who is signed in, in the provider's own words (account, plan, email); empty when nobody. */
export const authWho = (provider: ProviderView): string =>
  [provider.auth.label, provider.auth.email].filter(Boolean).join(' · ');

/** The kit's "run `codex login`" advice is replaced by the sign-in panel on this screen. */
export const signsInHere = (provider: ProviderView, config: InstanceConfig | undefined) =>
  cliOf(provider, config) !== null && provider.auth.status !== 'authenticated';
