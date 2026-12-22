import { useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { Copy, KeyRound } from '../../../design-system/components/xr/core/icons.js';
import { useI18n } from '../../../platform/i18n/i18n.js';

/** The invitation's one-time code (M49), shown this once; only its hash is kept. */
export function CodeOnce({ code }: { code: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard?.writeText(code).catch(() => undefined);
    setCopied(true);
  };
  return (
    <Callout icon={KeyRound}>
      <p className="x-code x-tnum">{code}</p>
      <p>{t('xr.share.code.once')}</p>
      <Button size="compact" icon={Copy} onClick={copy}>
        {copied ? t('xr.share.copied') : t('xr.share.code.copy')}
      </Button>
    </Callout>
  );
}
