import { useState } from 'react';
import { ConfirmDialog } from '../../../design-system/components/xr/core/Confirm.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { useL } from '../../l10n.js';
import type { Bank } from '../../sim/data-library.js';
import { renameBank } from '../../sim/library-actions.js';

/** Renames a bank; everything that points to it follows. */
export function RenameBank({
  bank,
  open,
  onClose,
}: {
  bank: Bank;
  open: boolean;
  onClose(): void;
}) {
  const l = useL();
  const [name, setName] = useState(bank.name);
  return (
    <ConfirmDialog
      open={open}
      title={l('Rename bank', 'إعادة تسمية البنك')}
      confirm={l('Rename', 'أعد التسمية')}
      cancel={l('Cancel', 'إلغاء')}
      disabled={!name.trim()}
      onConfirm={() => renameBank(bank.id, name.trim())}
      onClose={onClose}
    >
      <TextField label={l('Name', 'الاسم')} value={name} onChange={setName} />
    </ConfirmDialog>
  );
}
