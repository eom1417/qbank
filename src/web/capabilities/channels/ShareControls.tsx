import type { ShareSecretResponse, ShareView } from '../../../contracts/sharing.js';
import { Alert, Button, ConfirmButton, Row, Stack } from '../../design-system/index.js';
import { useAction } from '../../platform/forms/use-submit.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { controlsOf } from './share-controls.js';

interface Props {
  share: ShareView;
  onChanged(): void;
  /** A renewed key or link, to show once. */
  onSecret(created: ShareSecretResponse): void;
}

/** Question 6, control: pause or resume, renew the secret, end, archive, delete. */
export function ShareControls({ share, onChanged, onSecret }: Props) {
  const { t } = useI18n();
  const act = useAction(async (work: () => Promise<unknown>) => {
    await work();
    onChanged();
  });
  const controls = controlsOf(share, onSecret);
  return (
    <Stack>
      {act.error && <Alert tone="error">{t(act.error)}</Alert>}
      <Row>
        {controls.map((c) =>
          c.confirm ? (
            <ConfirmButton
              key={c.label}
              label={t(c.label)}
              confirmLabel={t(c.confirm)}
              busy={act.busy}
              onConfirm={() => void act.run(c.run)}
            />
          ) : (
            <Button
              key={c.label}
              variant="secondary"
              busy={act.busy}
              onClick={() => void act.run(c.run)}
            >
              {t(c.label)}
            </Button>
          ),
        )}
      </Row>
    </Stack>
  );
}
