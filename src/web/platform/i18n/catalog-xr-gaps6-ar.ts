import type { xrGaps6En } from './catalog-xr-gaps6-en.js';

export const xrGaps6Ar: Record<keyof typeof xrGaps6En, string> = {
  'xr.gaps6.google': 'تسجّل الدخول عبر Google، فلا كلمة مرور لتغييرها هنا.',
  'local.devices.lanOff.link':
    'لا يستطيع الجوال فتح عنوان هذا الجهاز الداخلي. شغّل QBank بالأمر npm run qbank -- --lan ثم افتح الرابط الظاهر هنا على جوالك (على نفس شبكة الواي فاي فقط).',
  'xr.gaps6.backup.meta': '{reason} · {questions} سؤالًا · {size} م.ب',
  'xr.gaps6.backup.counts':
    '{label}: {banks} بنوك · {questions} سؤالًا · {sessions} جلسات · {pictures} صور',
  'xr.gaps6.backup.copied': 'آخر نسخ: {when}',
  'xr.gaps6.import.failed': 'تعذّر الاستيراد',
  'xr.gaps6.import.partial': 'استُورد جزئيًا فقط',
  'xr.gaps6.due.title': 'مستحقة اليوم',
  'xr.gaps6.due.start': 'راجع {n} مستحقة',
  'xr.gaps6.due.why': '{streak} إجابات صحيحة متتالية · المراجعة التالية بعد {days} أيام',
  'xr.gaps6.due.none': 'لا شيء مستحق اليوم. بدلًا منه: {new} لم تُجب عنها، و{weak} ضعيفة.',
  'xr.gaps6.fault': '{n} إجابات خاطئة أُبلغ عنها كمشكلة في السؤال. قد يكون الخلل في السؤال لا فيك.',
  'xr.gaps6.quality.file': 'الكتاب',
  'xr.gaps6.trend.small': '{n} من هذه الأسابيع فيها إجابات قليلة: اقرأها بحذر.',
  'xr.gaps6.mix': 'ضمّت هذه الخلطة الذكية {new} جديدة و{weak} ضعيفة أو خاطئة و{due} مستحقة.',
};
