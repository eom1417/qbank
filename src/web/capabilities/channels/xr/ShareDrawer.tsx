import { useState, type ReactNode } from 'react';
import type { ShareSecretResponse, ShareView } from '../../../../contracts/sharing.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { ConfirmDialog } from '../../../design-system/components/xr/core/Confirm.js';
import { Dialog } from '../../../design-system/components/xr/core/Dialog.js';
import { Tabs } from '../../../design-system/components/xr/core/Tabs.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { Problem } from '../../library/xr/Problem.js';
import { controlsOf, type Control } from '../share-controls.js';
import { usesLabel } from '../share-labels.js';
import { AgentNumbers, ShareResults } from './ShareNumbers.js';
import { ShareRecord, ShareRules } from './SharePanels.js';

type View = 'rules' | 'timeline' | 'numbers';

/** The consequence of each deliberate step, said before it is taken. */
const CONSEQUENCE: Partial<Record<MessageKey, MessageKey>> = {
  'sharing.renew.agent': 'xr.channels.renew.body',
  'sharing.renew.link': 'xr.channels.renew.body',
  'sharing.end': 'xr.channels.end.body',
  'sharing.archive': 'xr.channels.archive.body',
  'sharing.delete': 'xr.channels.delete.body',
};

interface DrawerProps {
  share: ShareView | null;
  onClose(): void;
  onChanged(): void;
  onSecret(created: ShareSecretResponse): void;
}

/** Pause or resume at once; renew, end, archive and delete only after their consequence. */
function Controls({ share, onChanged, onSecret }: DrawerProps & { share: ShareView }) {
  const { t } = useI18n();
  const [asking, setAsking] = useState<Control | null>(null);
  const act = useAction(async (control: Control) => {
    await control.run();
    onChanged();
  });
  const pick = (control: Control) => (control.confirm ? setAsking(control) : void act.run(control));
  const body = asking ? CONSEQUENCE[asking.label] : undefined;
  return (
    <>
      <div className="x-actions">
        {controlsOf(share, onSecret).map((c) => (
          <Button
            key={c.label}
            size="compact"
            variant={c.label === 'sharing.delete' ? 'quiet' : 'secondary'}
            disabled={act.busy}
            onClick={() => pick(c)}
          >
            {t(c.label)}
          </Button>
        ))}
      </div>
      <Problem error={act.error} />
      <ConfirmDialog
        open={asking !== null}
        title={asking ? t(asking.label) : ''}
        confirm={asking ? t(asking.label) : ''}
        cancel={t('xr.channels.keep')}
        tone="danger"
        onConfirm={() => asking && void act.run(asking)}
        onClose={() => setAsking(null)}
      >
        <p>{body ? t(body) : ''}</p>
      </ConfirmDialog>
    </>
  );
}

function Summary({ share }: { share: ShareView }) {
  const { t } = useI18n();
  return (
    <p className="x-hint">
      {t(`sharing.kind.${share.kind}`)} · {t(`sharing.status.${share.status}`)} ·{' '}
      {t('sharing.ready')}: {share.ready} · {t(usesLabel(share.kind))}: {share.uses} ·{' '}
      <bdi>{share.keyPrefix}…</bdi>
    </p>
  );
}

function panelOf(view: View, share: ShareView): ReactNode {
  if (view === 'rules') return <ShareRules share={share} />;
  if (view === 'timeline') return <ShareRecord id={share.id} />;
  if (share.kind === 'agent') return <AgentNumbers id={share.id} />;
  return <ShareResults id={share.id} />;
}

/** One share opened (side panel): its controls, then its rules, its record and its numbers. */
export function ShareDrawer(props: DrawerProps) {
  const { t } = useI18n();
  const [view, setView] = useState<View>('rules');
  const { share } = props;
  const numbers = share?.kind === 'agent' ? 'sharing.view.stats' : 'sharing.view.results';
  const tabs = [
    { id: 'rules' as const, label: t('sharing.view.rules') },
    { id: 'timeline' as const, label: t('sharing.view.timeline') },
    { id: 'numbers' as const, label: t(numbers) },
  ];
  return (
    <Dialog
      open={share !== null}
      onClose={props.onClose}
      title={share?.name ?? ''}
      closeLabel={t('xr.share.close')}
      variant="drawer"
    >
      {share && <Summary share={share} />}
      {share && <Controls {...props} share={share} />}
      {share && (
        <Tabs<View> label={share.name} tabs={tabs} current={view} onChange={setView}>
          {panelOf(view, share)}
        </Tabs>
      )}
    </Dialog>
  );
}
