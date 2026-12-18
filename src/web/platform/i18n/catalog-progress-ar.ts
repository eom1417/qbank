import type { progressEn } from './catalog-progress-en.js';

/** نصوص تقدّم الاستيراد المباشر (M51)؛ المفاتيح نفسها في catalog-progress-en.ts. */
export const progressAr: Record<keyof typeof progressEn, string> = {
  'import.live.title': 'تقدّم الاستيراد',
  'import.live.working': 'جارٍ العمل: لا عدّ لهذه الخطوة',
  'import.live.pages': 'صفحة',
  'import.live.offline': 'انقطع الاتصال. نعيد المحاولة؛ والاستيراد مستمر على الخادم.',
};
