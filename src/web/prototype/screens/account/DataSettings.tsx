import { useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Dialog } from '../../../design-system/components/xr/core/Dialog.js';
import { InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import {
  Check,
  Download,
  FolderTree,
  Trash2,
} from '../../../design-system/components/xr/core/icons.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useL } from '../../l10n.js';
import { go } from '../../router.js';
import { useDb } from '../../sim/db.js';

function DeleteAccount({ open, onClose }: { open: boolean; onClose(): void }) {
  const l = useL();
  const word = l('DELETE', 'حذف');
  const [typed, setTyped] = useState('');
  const footer = (
    <>
      <Button onClick={onClose}>{l('Keep my account', 'أبقِ حسابي')}</Button>
      <Button variant="danger" disabled={typed !== word} onClick={() => go('#/landing')}>
        {l('Delete account', 'احذف الحساب')}
      </Button>
    </>
  );
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={l('Delete your account?', 'حذف حسابك؟')}
      closeLabel={l('Close', 'إغلاق')}
      size="small"
      footer={footer}
    >
      <p>
        {l(
          'Your banks, books, notes and results are deleted, and people you invited lose access. Backups are removed within 30 days. This cannot be undone. (Simulated: nothing is deleted here.)',
          'تُحذف بنوكك وكتبك وملاحظاتك ونتائجك ويفقد المدعوون الوصول. تُزال النسخ الاحتياطية خلال 30 يومًا. لا يمكن التراجع. (محاكاة: لا يُحذف شيء هنا.)',
        )}
      </p>
      <TextField
        label={l(`Type ${word} to confirm`, `اكتب ${word} للتأكيد`)}
        value={typed}
        onChange={setTyped}
      />
    </Dialog>
  );
}

/** Export, backups and account deletion; deletion is never one click. */
export function DataSettings() {
  const l = useL();
  const owner = useDb().role === 'owner';
  const [exported, setExported] = useState(false);
  const [deleting, setDeleting] = useState(false);
  return (
    <PageSection title={l('Data and privacy', 'البيانات والخصوصية')}>
      <p className="proto-hint">
        {l(
          'Your data is backed up daily. Original book files are deleted 7 days after their import ends.',
          'تُنسخ بياناتك احتياطيًا يوميًا. تُحذف ملفات الكتب الأصلية بعد 7 أيام من انتهاء استيرادها.',
        )}
      </p>
      <div className="proto-actions">
        <Button icon={Download} onClick={() => setExported(true)}>
          {l('Export my data', 'صدّر بياناتي')}
        </Button>
        {exported && (
          <InlineStatus tone="quiet" icon={Check}>
            {l(
              'Export prepared (simulated). The real app emails a download link.',
              'جُهّز التصدير (محاكاة). يرسل التطبيق الحقيقي رابط تنزيل بالبريد.',
            )}
          </InlineStatus>
        )}
      </div>
      {owner && (
        <div className="proto-actions">
          <Button variant="quiet" icon={FolderTree} onClick={() => go('#/library/classification')}>
            {l('Manage classification', 'إدارة التصنيف')}
          </Button>
        </div>
      )}
      <div className="proto-actions">
        <Button variant="quiet" icon={Trash2} onClick={() => setDeleting(true)}>
          {l('Delete account…', 'احذف الحساب…')}
        </Button>
      </div>
      <DeleteAccount open={deleting} onClose={() => setDeleting(false)} />
    </PageSection>
  );
}
