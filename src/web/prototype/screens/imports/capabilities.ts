import type { L } from '../../l10n.js';
import type { Capability } from '../../sim/data-imports.js';

const TEXT: Record<Capability, [string, string, string, string]> = {
  mapping: [
    'Mapping help',
    'مساعدة التخطيط',
    'Sends page thumbnails to find where questions start.',
    'يرسل مصغرات الصفحات لتحديد بدايات الأسئلة.',
  ],
  reading: [
    'Reading help',
    'مساعدة القراءة',
    'Sends hard-to-read page images for text recognition.',
    'يرسل صور الصفحات الصعبة للتعرف على النص.',
  ],
  correction: [
    'Text correction',
    'تصحيح النص',
    'Sends extracted text to fix obvious reading errors.',
    'يرسل النص المستخرج لتصحيح أخطاء القراءة الواضحة.',
  ],
  organisation: [
    'Organisation',
    'التنظيم',
    'Sends question text to separate case, stem and options.',
    'يرسل نص السؤال لفصل الحالة والسؤال والخيارات.',
  ],
  'missing-answer': [
    'Find missing answer',
    'إيجاد الإجابة المفقودة',
    'Sends a question without a printed key; the result stays a suggestion.',
    'يرسل سؤالًا بلا مفتاح مطبوع؛ تبقى النتيجة اقتراحًا.',
  ],
  verify: [
    'Verify answer',
    'التحقق من الإجابة',
    'Sends the question and printed key to flag disagreements.',
    'يرسل السؤال والمفتاح المطبوع للإشارة إلى الاختلاف.',
  ],
  explain: [
    'Additional explanations',
    'شروح إضافية',
    'Sends a question when you ask for an explanation.',
    'يرسل السؤال عندما تطلب شرحًا.',
  ],
  classify: [
    'Classification',
    'التصنيف',
    'Sends question text to suggest classifications.',
    'يرسل نص السؤال لاقتراح تصنيفات.',
  ],
  audit: [
    'Independent audit',
    'تدقيق مستقل',
    'Sends a sample to a second provider to cross-check.',
    'يرسل عينة إلى مزوّد ثانٍ للتحقق المتقاطع.',
  ],
};

/** Each capability in one line: what it does and what it sends (Settings › AI and imports). */
export function capabilityText(c: Capability, l: L): { name: string; sends: string } {
  const [en, ar, sendsEn, sendsAr] = TEXT[c];
  return { name: l(en, ar), sends: l(sendsEn, sendsAr) };
}
