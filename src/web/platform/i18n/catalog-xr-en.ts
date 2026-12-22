import { xrAccountEn } from './catalog-xr-account-en.js';
import { xrEntryEn } from './catalog-xr-entry-en.js';
import { xrLibraryEn } from './catalog-xr-library-en.js';
import { xrStudyAreaEn } from './catalog-xr-studyarea-en.js';
import { xrGaps5En } from './catalog-xr-gaps5-en.js';
import { xrImportsEn } from './catalog-xr-imports-en.js';
import { xrHomeEn } from './catalog-xr-home-en.js';
import { xrShareEn } from './catalog-xr-share-en.js';
import { xrStudyEn } from './catalog-xr-study-en.js';

/** The new experience's shell (BE-15): its five destinations and the account menu. */
export const xrEn = {
  'xr.nav.main': 'Main',
  'xr.nav.home': 'Home',
  'xr.nav.study': 'Study',
  'xr.nav.library': 'Library',
  'xr.nav.insights': 'Insights',
  'xr.nav.imports': 'Imports',
  'xr.account': 'Account',
  'xr.settings': 'Settings',
  'xr.help': 'Help and shortcuts',
  'xr.operator': 'Operator',
  'xr.classic': 'Back to the classic look',
  'xr.signOut': 'Sign out',
  'xr.close': 'Close',
  'xr.try': 'Try the new QBank',
  'xr.try.about':
    'The redesigned study screens, connected to your own questions. You can go back to the classic look at any time from the account menu.',
  ...xrStudyEn,
  ...xrHomeEn,
  ...xrShareEn,
  ...xrImportsEn,
  ...xrAccountEn,
  ...xrEntryEn,
  ...xrLibraryEn,
  ...xrStudyAreaEn,
  ...xrGaps5En,
} as const;
