import type { InstanceConfig, ProviderView } from '../../../contracts/providers.js';
import { Button, ConfirmButton, Row } from '../../design-system/index.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { useProviderButtons } from './use-provider-tasks.js';

interface ActionsProps {
  provider: ProviderView;
  /** The stored config; absent for a built-in default instance. */
  config: InstanceConfig | undefined;
  onError(error: unknown): void;
}

/** The buttons of one provider; an added instance can also be removed (two clicks). */
export function ProviderActions({ provider, config, onError }: ActionsProps) {
  const { t } = useI18n();
  const actions = useProviderButtons(provider, config, onError);
  const { remove } = actions;
  return (
    <Row>
      {actions.buttons.map((b) => (
        <Button key={b.key} variant={b.variant} busy={actions.busy} onClick={b.press}>
          {b.text}
        </Button>
      ))}
      {remove && (
        <ConfirmButton
          label={t('providers.remove')}
          confirmLabel={t('providers.confirmRemove')}
          onConfirm={remove}
        />
      )}
    </Row>
  );
}
