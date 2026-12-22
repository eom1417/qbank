import {
  Alert,
  Button,
  Card,
  ConfirmButton,
  CodeText,
  MutedText,
  QrCode,
  Stack,
  Subtitle,
} from '../../design-system/index.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { useSession } from './session.js';
import { usePairing } from './use-pairing.js';

/** The link that opens this local QBank on another device (DEC-31). Local mode only. */
export function DevicesCard() {
  const { mode } = useSession();
  return mode === 'local' ? <PairingLink /> : null;
}

function PairingLink() {
  const { t } = useI18n();
  const { pairing, copied, copy, signOutOthers } = usePairing();
  if (!pairing) return null;
  const { link, reachable } = pairing;
  return (
    <Card>
      <Stack>
        <Subtitle>{t('local.devices.title')}</Subtitle>
        <MutedText>{t('local.devices.lead')}</MutedText>
        {reachable ? (
          <QrCode value={link} label={t('local.devices.qr')} />
        ) : (
          <Alert tone="info">{t('local.devices.lanOff')}</Alert>
        )}
        <CodeText>{link}</CodeText>
        <Button variant="secondary" onClick={copy}>
          {t(copied ? 'local.devices.copied' : 'local.devices.copy')}
        </Button>
        <MutedText>{t('local.devices.install')}</MutedText>
        <MutedText>{t('local.devices.revokeLead')}</MutedText>
        {signOutOthers.error && <Alert tone="error">{t(signOutOthers.error)}</Alert>}
        <ConfirmButton
          label={t('local.devices.revoke')}
          confirmLabel={t('local.devices.revoke.confirm')}
          busy={signOutOthers.busy}
          onConfirm={() => void signOutOthers.run()}
        />
      </Stack>
    </Card>
  );
}
