import type { L } from '../../l10n.js';
import type { HeldReason } from '../../sim/data-imports.js';

const NAMES: Record<HeldReason, [string, string]> = {
  'missing-answer': ['Missing answer', 'إجابة مفقودة'],
  'missing-options': ['Missing options', 'خيارات مفقودة'],
  'missing-figure': ['Missing figure', 'صورة مفقودة'],
  'ambiguous-link': ['Ambiguous link', 'ربط غامض'],
  boundary: ['Boundary or foreign text', 'حدود أو نص دخيل'],
  'order-table': ['Order or table problem', 'مشكلة ترتيب أو جدول'],
  fidelity: ['Fidelity check', 'فحص المطابقة'],
  'import-error': ['Import error', 'خطأ استيراد'],
  duplicate: ['Duplicate', 'مكرر'],
  reported: ['Reported by a learner', 'بلاغ من متعلم'],
};

export const reasonName = (r: HeldReason, l: L) => l(...NAMES[r]);

const FIXES: Record<HeldReason, [string, string]> = {
  'missing-answer': [
    'The book printed no answer. Choose the key, or ask your AI provider for a suggestion.',
    'لم يطبع الكتاب إجابة. اختر المفتاح أو اطلب اقتراحًا من مزوّد الذكاء الاصطناعي.',
  ],
  'missing-options': [
    'Fewer than two options were read. Add the missing ones from the page.',
    'قُرئ أقل من خيارين. أضف الناقص من الصفحة.',
  ],
  'missing-figure': [
    'The question refers to a figure that was not found. Reread the page or attach it.',
    'يشير السؤال إلى صورة لم تُوجد. أعد قراءة الصفحة أو أرفقها.',
  ],
  'ambiguous-link': [
    'It may continue a case from the previous page. Reassemble to link it.',
    'قد يكمل حالة من الصفحة السابقة. أعد التجميع لربطه.',
  ],
  boundary: [
    'Text from the next question or a header may be mixed in. Compare with the page.',
    'قد يختلط نص السؤال التالي أو ترويسة. قارن بالصفحة.',
  ],
  'order-table': [
    'Table rows may be out of order. Compare with the page.',
    'قد تكون صفوف الجدول بغير ترتيبها. قارن بالصفحة.',
  ],
  fidelity: [
    'A check found words that differ from the page reading. Review the suggestion.',
    'وجد الفحص كلمات تختلف عن قراءة الصفحة. راجع الاقتراح.',
  ],
  'import-error': [
    'A step failed for this question. Retry the import step.',
    'فشلت خطوة لهذا السؤال. أعد خطوة الاستيراد.',
  ],
  duplicate: [
    'A very similar question exists. Keep both or exclude one in Duplicates.',
    'يوجد سؤال مشابه جدًا. أبقِ الاثنين أو استبعد واحدًا في المكررات.',
  ],
  reported: [
    'A learner reported a problem. Check the options against the page.',
    'أبلغ متعلم عن مشكلة. قارن الخيارات بالصفحة.',
  ],
};

export const reasonFix = (r: HeldReason, l: L) => l(...FIXES[r]);
