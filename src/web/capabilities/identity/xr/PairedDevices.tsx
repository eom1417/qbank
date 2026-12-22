import { useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { ConfirmDialog } from '../../../design-system/components/xr/core/Confirm.js';
import { Callout, InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { Check, Copy, LogOut, WifiOff } from '../../../design-system/components/xr/core/icons.js';
import { QrCode } from '../../../design-system/components/xr/core/QrCode.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { usePairing } from '../use-pairing.js';

/** Signing every other browser out makes a new link; the old one stops working (DEC-31). */
function SignOutOthers({ run }: { run: ReturnType<typeof usePairing>['signOutOthers'] }) {
  const { t } = useI18n();
  const [asking, setAsking] = useState(false);
  return (
    <>
      <p className="x-hint">{t('local.devices.revokeLead')}</p>
      <div className="x-actions">
        <Button icon={LogOut} disabled={run.busy} onClick={() => setAsking(true)}>
          {t('local.devices.revoke')}
        </Button>
        {run.error && <InlineStatus tone="danger">{t(run.error)}</InlineStatus>}
      </div>
      <ConfirmDialog
        open={asking}
        title={t('local.devices.revoke')}
        confirm={t('local.devices.revoke.confirm')}
        cancel={t('xr.close')}
        tone="danger"
        onConfirm={() => void run.run()}
        onClose={() => setAsking(false)}
      >
        <p>{t('local.devices.revokeLead')}</p>
      </ConfirmDialog>
    </>
  );
}

/**
 * Local mode only (DEC-31): the link that opens this QBank on the learner's other devices, as
 * a QR code to scan when a phone can reach it, copying it, and signing the other devices out.
 */
export function PairedDevices() {
  const { t } = useI18n();
  const { pairing, copied, copy, signOutOthers } = usePairing();
  if (!pairing) return null;
  return (
    <PageSection title={t('local.devices.title')}>
      <p className="x-hint">{t('local.devices.lead')}</p>
      {pairing.reachable ? (
        <QrCode value={pairing.link} label={t('local.devices.qr')} />
      ) : (
        <Callout icon={WifiOff}>{t('local.devices.lanOff')}</Callout>
      )}
      <p className="x-code">
        <bdi>{pairing.link}</bdi>
      </p>
      <div className="x-actions">
        <Button icon={Copy} onClick={copy}>
          {t('local.devices.copy')}
        </Button>
        {copied && (
          <InlineStatus tone="quiet" icon={Check}>
            {t('local.devices.copied')}
          </InlineStatus>
        )}
      </div>
      <SignOutOthers run={signOutOthers} />
    </PageSection>
  );
}
