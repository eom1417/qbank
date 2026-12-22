import { xrAccountAr } from './catalog-xr-account-ar.js';
import { xrEntryAr } from './catalog-xr-entry-ar.js';
import { xrGaps2Ar } from './catalog-xr-gaps2-ar.js';
import { xrHomeAr } from './catalog-xr-home-ar.js';
import type { xrEn } from './catalog-xr-en.js';
import { xrShareAr } from './catalog-xr-share-ar.js';
import { xrStudyAr } from './catalog-xr-study-ar.js';
import { xrStudyAreaAr } from './catalog-xr-studyarea-ar.js';

export const xrAr: Record<keyof typeof xrEn, string> = {
  'xr.nav.main': 'الرئيسي',
  'xr.nav.home': 'الرئيسية',
  'xr.nav.study': 'الدراسة',
  'xr.nav.library': 'المكتبة',
  'xr.nav.insights': 'الأداء',
  'xr.nav.imports': 'الاستيراد',
  'xr.account': 'الحساب',
  'xr.settings': 'الإعدادات',
  'xr.help': 'المساعدة والاختصارات',
  'xr.operator': 'المشغّل',
  'xr.classic': 'العودة إلى الشكل الكلاسيكي',
  'xr.signOut': 'تسجيل الخروج',
  'xr.close': 'إغلاق',
  'xr.try': 'جرّب QBank الجديد',
  'xr.try.about':
    'شاشات الدراسة المعاد تصميمها، متصلة بأسئلتك. يمكنك العودة إلى الشكل الكلاسيكي في أي وقت من قائمة الحساب.',
  ...xrStudyAr,
  ...xrHomeAr,
  ...xrShareAr,
  ...xrStudyAreaAr,
  ...xrAccountAr,
  ...xrEntryAr,
  ...xrGaps2Ar,
};
