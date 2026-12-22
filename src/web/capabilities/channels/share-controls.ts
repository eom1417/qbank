import type { ShareSecretResponse, ShareView } from '../../../contracts/sharing.js';
import type { MessageKey } from '../../platform/i18n/i18n.js';
import { changeShare, deleteShare, renewSecret } from './api.js';
import { allowedControls } from './share-labels.js';

export interface Control {
  shown: boolean;
  label: MessageKey;
  /** Set for the steps that take a second, deliberate click. */
  confirm?: MessageKey;
  run(): Promise<unknown>;
}

/**
 * Question 6, control: the lifecycle steps this share allows now, in the order they are offered
 * (pause or resume, renew the secret, end, archive, delete). The server refuses anything else.
 */
export function controlsOf(
  share: ShareView,
  /** A renewed key or link, to show once. */
  onSecret: (created: ShareSecretResponse) => void,
): Control[] {
  const can = allowedControls(share.status);
  const step = (action: 'pause' | 'resume' | 'end' | 'archive') => () =>
    changeShare(share.id, action);
  const all: Control[] = [
    { shown: can.pause, label: 'sharing.pause', run: step('pause') },
    { shown: can.resume, label: 'sharing.resume', run: step('resume') },
    {
      shown: can.renew,
      label: share.kind === 'agent' ? 'sharing.renew.agent' : 'sharing.renew.link',
      confirm: 'sharing.renewConfirm',
      run: async () => onSecret(await renewSecret(share.id)),
    },
    { shown: can.end, label: 'sharing.end', confirm: 'sharing.endConfirm', run: step('end') },
    {
      shown: can.archive,
      label: 'sharing.archive',
      confirm: 'sharing.archiveConfirm',
      run: step('archive'),
    },
    {
      shown: true,
      label: 'sharing.delete',
      confirm: 'sharing.deleteConfirm',
      run: () => deleteShare(share.id),
    },
  ];
  return all.filter((control) => control.shown);
}
