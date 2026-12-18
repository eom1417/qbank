import type { scopeEn } from './catalog-scope-en.js';

/** نصوص نطاق المذاكرة (M42)؛ المفاتيح نفسها في catalog-scope-en.ts. */
export const scopeAr: Record<keyof typeof scopeEn, string> = {
  'study.scope.sources': 'الكتب',
  'study.scope.years': 'سنوات الإصدار',
  'study.scope.noYear': 'بلا سنة',
  'study.scope.systems': 'الأجهزة والتخصصات',
  'study.scope.categories': 'الأقسام الرئيسية',
  'study.scope.subtopics': 'الموضوعات الفرعية في',
  'study.scope.topics': 'موضوعات أخرى',
  'study.scope.search': 'بحث',
  'study.scope.all': 'اختيار الكل',
  'study.scope.clear': 'مسح',
  'study.scope.none': 'لم تختر شيئاً: الكل.',
  'study.scope.untagged': 'الأسئلة غير المصنفة فقط',
  'study.scope.untaggedCount': 'غير المصنف هنا:',
  'study.scope.year': 'السنة',
  'study.scope.yearSave': 'حفظ السنة',
  'study.provenance.page': 'صفحة',
  'study.provenance.number': 'سؤال',
};
