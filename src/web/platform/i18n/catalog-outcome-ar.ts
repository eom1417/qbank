import type { outcomeEn } from './catalog-outcome-en.js';

/** نصوص نتيجة الاستيراد وقراءة الكتاب من جديد (M50). */
export const outcomeAr: Record<keyof typeof outcomeEn, string> = {
  'import.outcome.import': 'قُرئ الكتاب من ملف PDF الخاص به.',
  'import.outcome.reread': 'قُرئ الكتاب من جديد من ملف PDF الخاص به.',
  'import.outcome.retried': 'هذا التشغيل إعادة لتشغيل سابق.',
  'import.outcome.notFoundAgain': 'أسئلة جاهزة لم تجدها هذه القراءة (بقيت جاهزة)',
  'import.outcome.recheck':
    'فُحصت الأسئلة المحفوظة فقط: لم يُقرأ الكتاب نفسه من جديد. لقراءته مرة أخرى استخدم «اقرأ الكتاب من جديد» في صفحة البنك.',
  'import.outcome.questions': 'الأسئلة',
  'import.outcome.ready': 'جاهزة للمذاكرة',
  'import.outcome.held': 'تنتظر مراجعتك',
  'import.outcome.sourceAnswer': 'بإجابة الكتاب نفسه',
  'import.outcome.explanation': 'بشرح الكتاب',
  'import.outcome.pictures': 'بصور',
  'import.outcome.aiChanged': 'نص غيّره الذكاء الاصطناعي',
  'import.outcome.setAside': 'جُنّبت لأن القراءة الجديدة لم تجدها',
  'import.outcome.reasons': 'لماذا تنتظر الأسئلة',
  'source.reread': 'اقرأ الكتاب من جديد',
  'source.reread.lead':
    'يقرأ ملف PDF لهذا الكتاب من جديد صفحةً صفحة بالقراءة المجانية: بلا ذكاء اصطناعي وبلا إعادة صياغة. الأسئلة التي عدّلتها والإجابات التي حددتها وملاحظاتك وسجل مذاكرتك تبقى كما هي.',
  'source.reread.file': 'ملف PDF نفسه',
  'source.reread.needFile':
    'الملف الأصلي لهذا الكتاب لم يعد محفوظاً. اختر ملف PDF نفسه مرة أخرى لقراءته؛ أي ملف آخر يُرفض.',
  'source.reread.start': 'اقرأه من جديد',
  'review.reason.not_found_again': 'لم يُعثر عليه عند قراءة الكتاب من جديد؛ بقي جاهزاً',
  'review.reason.not_in_reread': 'لم يُعثر عليه عند قراءة الكتاب من جديد',
};
