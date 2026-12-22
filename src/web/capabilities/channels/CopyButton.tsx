import { Button } from '../../design-system/index.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { useCopied } from './use-copied.js';

/** Copies `text` and says so; the text itself is always shown beside it. */
export function CopyButton({ text }: { text: string }) {
  const { t } = useI18n();
  const { copied, copy } = useCopied();
  return (
    <Button variant="secondary" onClick={() => copy(text)}>
      {t(copied ? 'sharing.secret.copied' : 'sharing.secret.copy')}
    </Button>
  );
}
