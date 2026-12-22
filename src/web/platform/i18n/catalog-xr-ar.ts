import { xrClosingAr } from './catalog-xr-closing-ar.js';
import { xrStudyAr } from './catalog-xr-study-ar.js';
import { xrHomeAr } from './catalog-xr-home-ar.js';
import { xrShareAr } from './catalog-xr-share-ar.js';
import { xrImportsAr } from './catalog-xr-imports-ar.js';
import { xrLibraryAr } from './catalog-xr-library-ar.js';
import { xrEntryAr } from './catalog-xr-entry-ar.js';
import { xrAccountAr } from './catalog-xr-account-ar.js';
import { xrStudyAreaAr } from './catalog-xr-studyarea-ar.js';
import { xrGaps1Ar } from './catalog-xr-gaps1-ar.js';
import { xrGaps2Ar } from './catalog-xr-gaps2-ar.js';
import { xrGaps3Ar } from './catalog-xr-gaps3-ar.js';
import { xrGaps4Ar } from './catalog-xr-gaps4-ar.js';
import { xrGaps5Ar } from './catalog-xr-gaps5-ar.js';
import { xrGaps6Ar } from './catalog-xr-gaps6-ar.js';
import { xrParityAr } from './catalog-xr-parity-ar.js';
import { xrGaps7Ar } from './catalog-xr-gaps7-ar.js';
import type { xrEn } from './catalog-xr-en.js';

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
  'xr.signOut': 'تسجيل الخروج',
  'xr.close': 'إغلاق',
  ...xrStudyAr,
  ...xrHomeAr,
  ...xrShareAr,
  ...xrImportsAr,
  ...xrLibraryAr,
  ...xrEntryAr,
  ...xrAccountAr,
  ...xrStudyAreaAr,
  ...xrGaps1Ar,
  ...xrGaps2Ar,
  ...xrGaps3Ar,
  ...xrGaps4Ar,
  ...xrGaps5Ar,
  ...xrGaps6Ar,
  ...xrGaps7Ar,
  ...xrParityAr,
  ...xrClosingAr,
};
