import type { xrGaps3En } from './catalog-xr-gaps3-en.js';

/** Gap G3 in Arabic. */
export const xrGaps3Ar: Record<keyof typeof xrGaps3En, string> = {
  'xr.g3.examYear': 'سنة الامتحان',
  'xr.g3.dropped': 'لم تعد الاختيارات أعلاه تتيحها فأُزيلت: {names}.',
  'xr.g3.upTo': 'حتى {n}',
  'xr.g3.shared': 'مشارك معك',
  'xr.g3.sharedBy': 'مشارك من {name} · للقراءة فقط',
  'xr.g3.sharedAbout': 'بنوك مشاركة معك. للقراءة فقط: يمكنك دراستها وعلاماتك خاصة بك.',
  'xr.g3.studyBank': 'ادرس هذا البنك',
  'xr.g3.studyQuestion': 'ادرس هذا السؤال',
  'xr.g3.noShared': 'لا شيء مشارك معك.',
  'xr.g3.accessEnded': 'لم يعد هذا البنك مشاركًا معك.',
} as const;
