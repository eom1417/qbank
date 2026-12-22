import { useState } from 'react';
import type { BankResponse } from '../../../../contracts/library.js';
import { ConfirmDialog } from '../../../design-system/components/xr/core/Confirm.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { useI18n } from '../../../platform/i18n/i18n.js';

/** Renames a bank; everything that points to it follows (the save is the caller's). */
export function RenameBank({
  bank,
  open,
  onClose,
  onRename,
}: {
  bank: BankResponse;
  open: boolean;
  onClose(): void;
  onRename(name: string): void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState(bank.name);
  return (
    <ConfirmDialog
      open={open}
      title={t('xr.bank.renameTitle')}
      confirm={t('xr.bank.renameConfirm')}
      cancel={t('xr.lib.cancel')}
      disabled={!name.trim()}
      onConfirm={() => onRename(name.trim())}
      onClose={onClose}
    >
      <TextField label={t('xr.lib.name')} value={name} onChange={setName} />
    </ConfirmDialog>
  );
}
