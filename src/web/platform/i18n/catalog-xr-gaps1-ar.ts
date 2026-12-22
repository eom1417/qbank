import type { xrGaps1En } from './catalog-xr-gaps1-en.js';

/** Rounds in the new experience (DEC-67), in Arabic. */
export const xrGaps1Ar: Record<keyof typeof xrGaps1En, string> = {
  'xrg1.rounds.weeklyExam': 'اختبار أسبوعي',
  'xrg1.rounds.size.weekly': 'أسئلة علّمها الأعضاء',
  'xrg1.rounds.size.weeklyExam': 'أسئلة معلَّمة وأخرى أُجيب عنها خطأً',
  'xrg1.rounds.empty':
    'لا أسئلة مشتركة هذا الأسبوع بعد. تتكوّن هذه المجموعة من الأسئلة التي علّمها الأعضاء الذين يشاركون أسئلتهم المعلَّمة.',
  'xrg1.rounds.shareFlags.hint':
    'الأسئلة التي علَّمتها، وللاختبار الأسبوعي الأسئلة التي أخطأت فيها. لا إجاباتك ولا ملاحظاتك ولا اسمك.',
  'xrg1.rounds.exam.title': 'اختبار هذا الأسبوع',
  'xrg1.rounds.exam.none': 'لا اختبار أسبوعي بعد. نتائجك تراها أنت وحدك.',
  'xrg1.rounds.compare.week': 'أصبت هذا الأسبوع في {correct} من {total}.',
  'xrg1.rounds.new': 'جولة جديدة',
  'xrg1.rounds.banks': 'بنوك الجولة',
  'xrg1.rounds.end.body': 'لا يستطيع أحد بدء جلسة جديدة فيها. تبقى الجلسات الماضية في سجل كل عضو.',
  'xrg1.rounds.cancel': 'إلغاء',
};
