import type { L } from '../../l10n.js';
import type { HeldReason } from '../../sim/data-imports.js';
import type { Editable } from '../../sim/editing.js';

export type OperationId = 'recheck' | 'reread' | 'reassemble' | 'retry' | 'enhance' | 'reclassify';
export const OPERATIONS: readonly OperationId[] = [
  'recheck',
  'reread',
  'reassemble',
  'retry',
  'enhance',
  'reclassify',
];

/** Name, what it does, what it changes, and what it settles (simulated outcome). */
const TEXT: Record<OperationId, [string, string, string, string, string, string]> = {
  recheck: [
    'Recheck',
    'أعد الفحص',
    'Runs the quality checks again on the saved text. The text is not changed; reasons may clear or come back.',
    'يعيد فحوص الجودة على النص المحفوظ. لا يتغير النص؛ قد تزول الأسباب أو تعود.',
    'Checks ran again on the saved text.',
    'أُعيدت الفحوص على النص المحفوظ.',
  ],
  reread: [
    'Reread page',
    'أعد قراءة الصفحة',
    'Reads this page from the original image again. The extracted text of this question is replaced; edits you have not saved are lost.',
    'يقرأ هذه الصفحة من صورة الأصل مجددًا. يُستبدل النص المستخرج لهذا السؤال وتضيع التعديلات غير المحفوظة.',
    'The page was read again (simulated). The figure and boundaries were found.',
    'أُعيدت قراءة الصفحة (محاكاة). وُجدت الصورة والحدود.',
  ],
  reassemble: [
    'Reassemble',
    'أعد التجميع',
    'Links this question again to its case and neighbouring questions. The text stays; only the links change.',
    'يربط هذا السؤال مجددًا بحالته والأسئلة المجاورة. يبقى النص وتتغير الروابط فقط.',
    'Linked to the case on the previous page (simulated).',
    'رُبط بالحالة في الصفحة السابقة (محاكاة).',
  ],
  retry: [
    'Retry import step',
    'أعد خطوة الاستيراد',
    'Runs only the import step that failed for this question. Nothing else in the import runs again.',
    'يعيد فقط خطوة الاستيراد التي فشلت لهذا السؤال. لا يُعاد شيء آخر.',
    'The failed step finished this time (simulated).',
    'اكتملت الخطوة الفاشلة هذه المرة (محاكاة).',
  ],
  enhance: [
    'AI enhance',
    'تحسين بالذكاء الاصطناعي',
    'Asks your AI provider for cleaner wording. It is shown as a difference; nothing changes until you accept it.',
    'يطلب من مزوّد الذكاء الاصطناعي صياغة أنظف. تظهر كفروق ولا يتغير شيء حتى تقبلها.',
    'A suggestion is ready below (simulated, no real call).',
    'الاقتراح جاهز أدناه (محاكاة دون استدعاء).',
  ],
  reclassify: [
    'Reclassify',
    'أعد التصنيف',
    'Suggests a classification again from the text. The question, options and answer stay the same.',
    'يقترح تصنيفًا من النص مجددًا. يبقى السؤال والخيارات والإجابة كما هي.',
    'Classification suggestions are waiting in Classification.',
    'اقتراحات التصنيف بانتظارك في التصنيف.',
  ],
};

export const opName = (id: OperationId, l: L) => l(TEXT[id][0], TEXT[id][1]);
export const opWhat = (id: OperationId, l: L) => l(TEXT[id][2], TEXT[id][3]);
export const opDone = (id: OperationId, l: L) => l(TEXT[id][4], TEXT[id][5]);

const SETTLES: Record<OperationId, readonly HeldReason[]> = {
  recheck: [],
  reread: ['missing-figure', 'boundary', 'order-table'],
  reassemble: ['ambiguous-link'],
  retry: ['import-error'],
  enhance: [],
  reclassify: [],
};
export const settles = (id: OperationId) => SETTLES[id];

/** Why an operation cannot run now, or null when it can. */
export function unavailable(id: OperationId, e: Editable, aiOn: boolean, l: L): string | null {
  if (id === 'reread' && e.originalDeleted)
    return l('The original was deleted after 7 days.', 'حُذف الأصل بعد 7 أيام.');
  if (id === 'retry' && !e.reasons.includes('import-error'))
    return l('No import step failed for this question.', 'لم تفشل أي خطوة استيراد لهذا السؤال.');
  if (id === 'enhance' && !aiOn)
    return l(
      'Needs a connected provider and the correction capability.',
      'يحتاج مزوّدًا متصلًا وقدرة التصحيح.',
    );
  return null;
}
