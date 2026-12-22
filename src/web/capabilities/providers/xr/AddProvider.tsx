import type { DriverView } from '../../../../contracts/providers.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Dialog } from '../../../design-system/components/xr/core/Dialog.js';
import { SelectField, TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { useAddProvider } from '../use-provider-tasks.js';

type Add = ReturnType<typeof useAddProvider>;

/** The driver's API-key and similar fields (the kit's environmentFields), write-only. */
function EnvironmentFields({ add }: { add: Add }) {
  const fields = add.chosen?.environmentFields ?? [];
  return fields.map((field) => (
    <TextField
      key={field.name}
      label={field.label}
      hint={field.description}
      type={field.sensitive ? 'password' : 'text'}
      autoComplete="off"
      value={add.environment[field.name] ?? ''}
      onChange={(value) => add.setEnvironment({ ...add.environment, [field.name]: value })}
    />
  ));
}

interface AddProps {
  drivers: readonly DriverView[];
  open: boolean;
  onClose(): void;
  onError(error: unknown): void;
}

/**
 * Another account or tool (side panel): any driver the kit knows, with its API-key fields.
 * Adding a provider turns no AI capability on; each one stays off until asked for.
 */
export function AddProvider({ drivers, open, onClose, onError }: AddProps) {
  const { t } = useI18n();
  const add = useAddProvider(drivers, onError);
  const options = add.ordered.map((d) => ({ value: d.driverKind, label: d.label }));
  const submit = async () => {
    await add.add.run();
    onClose();
  };
  const footer = (
    <Button variant="primary" disabled={!add.driver || add.add.busy} onClick={() => void submit()}>
      {t('add.submit')}
    </Button>
  );
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('add.title')}
      closeLabel={t('xr.share.close')}
      variant="drawer"
      footer={footer}
    >
      <div className="x-form">
        <SelectField
          label={t('add.driver')}
          value={add.driver}
          options={options}
          onChange={add.setDriver}
        />
        <TextField label={t('add.name')} value={add.name} onChange={add.setName} />
        <EnvironmentFields add={add} />
        <p className="x-hint">{t('xr.ai.capabilities')}</p>
      </div>
    </Dialog>
  );
}
