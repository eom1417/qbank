import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import { Archive } from '../../../design-system/components/xr/core/icons.js';
import { useL } from '../../l10n.js';
import type { Editable } from '../../sim/editing.js';

const base = import.meta.env.BASE_URL;

/** The source page beside the extraction; after the 7-day retention it is gone for good. */
export function OriginalPage({ e }: { e: Editable }) {
  const l = useL();
  if (e.originalDeleted)
    return (
      <EmptyState
        icon={Archive}
        title={l('Original deleted', 'حُذف الأصل')}
        body={l(
          'Original files are kept for 7 days after an import ends, then deleted. You can still edit the text; rereading the page is no longer possible.',
          'تُحفظ الملفات الأصلية 7 أيام بعد انتهاء الاستيراد ثم تُحذف. ما زال بإمكانك تحرير النص، لكن لا يمكن إعادة قراءة الصفحة.',
        )}
      />
    );
  const where =
    e.page > 0 ? l(`Page ${e.page}`, `الصفحة ${e.page}`) : l('Source page', 'صفحة المصدر');
  return (
    <figure className="proto-page">
      <img
        src={`${base}media/book-page.svg`}
        alt={l(`Simulated image of ${where} from ${e.book}`, `صورة محاكاة لـ${where} من ${e.book}`)}
      />
      <figcaption className="proto-hint">
        <bdi>{`${e.book} · ${where}`}</bdi> · {l('simulated page image', 'صورة صفحة محاكاة')}
      </figcaption>
    </figure>
  );
}
