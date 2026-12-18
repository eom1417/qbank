import type { classesEn } from './catalog-classes-en.js';

/** نصوص إدارة التصنيفات (M51)؛ المفاتيح نفسها في catalog-classes-en.ts. */
export const classesAr: Record<keyof typeof classesEn, string> = {
  'classes.level': 'المستوى',
  'classes.level.none': 'غير مجمّع',
  'classes.level.system': 'مادة أو جهاز',
  'classes.level.category': 'تصنيف رئيسي',
  'classes.level.subtopic': 'موضوع فرعي',
  'classes.parents': 'يندرج تحت',
  'classes.noParents': 'لا شيء يندرج تحته بعد.',
  'classes.aliases': 'أسماء أخرى (افصل بفاصلة)',
  'classes.edit': 'تعديل',
  'classes.close': 'إغلاق',
  'classes.mergeInto': 'دمج في',
  'classes.mergeNone': 'اختر…',
  'classes.merge': 'دمج',
  'classes.confirmMerge': 'دمج: تنتقل الأسئلة ويصبح هذا الاسم اسماً آخر',
  'classes.ungrouped': 'غير مجمّع',
  'classes.under': 'تحت',
  'classes.bulk.choose': 'تصنيف للأسئلة المختارة',
  'classes.bulk.add': 'أضف إلى المختارة',
  'classes.bulk.remove': 'أزل من المختارة',
  'classes.bulk.done': 'الأسئلة التي تغيّرت:',
  'classes.bulk.pick': 'اختر',
  'classes.bulk.all': 'اختر كل المعروضة',
};
