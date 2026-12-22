import type { ShareSecretResponse } from '../../../../contracts/sharing.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Dialog } from '../../../design-system/components/xr/core/Dialog.js';
import { Copy } from '../../../design-system/components/xr/core/icons.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { QrCode } from '../../../design-system/components/xr/core/QrCode.js';
import { agentUsage, secretLink } from '../secret-use.js';
import { useCopied } from '../use-copied.js';

/** Something to copy exactly: the text itself, then its button. */
function Copyable({ text }: { text: string }) {
  const { t } = useI18n();
  const { copied, copy } = useCopied();
  return (
    <>
      <p className="x-code">
        <bdi>{text}</bdi>
      </p>
      <div className="x-actions">
        <Button size="compact" icon={Copy} onClick={() => copy(text)}>
          {t(copied ? 'sharing.secret.copied' : 'sharing.secret.copy')}
        </Button>
      </div>
    </>
  );
}

type Usage = ReturnType<typeof agentUsage>;

/** How an outside program uses its key: the batch call, or an MCP client. */
function ProgramUse({ usage }: { usage: Usage }) {
  const { t } = useI18n();
  return (
    <>
      <p className="x-hint">{t('sharing.secret.example')}</p>
      <p className="x-code">{usage.curl}</p>
      <p className="x-hint">{t('sharing.secret.mcp')}</p>
      <p className="x-code">{usage.mcp}</p>
    </>
  );
}

/** A new or renewed key (agent) or link (people): shown this once, never again (DEC-39). */
export function SecretDialog(props: { created: ShareSecretResponse | null; onClose(): void }) {
  const { t } = useI18n();
  const { created } = props;
  const link = created ? secretLink(created, window.location.origin) : null;
  const title = t(link ? 'sharing.secret.linkTitle' : 'sharing.secret.keyTitle');
  const footer = (
    <Button variant="primary" onClick={props.onClose}>
      {t('sharing.secret.hide')}
    </Button>
  );
  return (
    <Dialog
      open={created !== null}
      onClose={props.onClose}
      title={title}
      closeLabel={t('xr.share.close')}
      footer={footer}
    >
      <p className="x-hint">{t('sharing.secret.once')}</p>
      {created && <Copyable text={link ?? created.secret} />}
      {link && <QrCode value={link} label={t('sharing.secret.qr')} />}
      {created && !link && (
        <ProgramUse usage={agentUsage(window.location.origin, created.secret)} />
      )}
    </Dialog>
  );
}
