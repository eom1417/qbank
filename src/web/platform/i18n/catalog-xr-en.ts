import { xrClosingEn } from './catalog-xr-closing-en.js';
import { xrStudyEn } from './catalog-xr-study-en.js';
import { xrHomeEn } from './catalog-xr-home-en.js';
import { xrShareEn } from './catalog-xr-share-en.js';
import { xrImportsEn } from './catalog-xr-imports-en.js';
import { xrLibraryEn } from './catalog-xr-library-en.js';
import { xrEntryEn } from './catalog-xr-entry-en.js';
import { xrAccountEn } from './catalog-xr-account-en.js';
import { xrStudyAreaEn } from './catalog-xr-studyarea-en.js';
import { xrGaps1En } from './catalog-xr-gaps1-en.js';
import { xrGaps2En } from './catalog-xr-gaps2-en.js';
import { xrGaps3En } from './catalog-xr-gaps3-en.js';
import { xrGaps4En } from './catalog-xr-gaps4-en.js';
import { xrGaps5En } from './catalog-xr-gaps5-en.js';
import { xrGaps6En } from './catalog-xr-gaps6-en.js';
import { xrParityEn } from './catalog-xr-parity-en.js';
import { xrGaps7En } from './catalog-xr-gaps7-en.js';
/** The shell: its five destinations and the account menu. */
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
  'xr.signOut': 'Sign out',
  'xr.close': 'Close',
  ...xrStudyEn,
  ...xrHomeEn,
  ...xrShareEn,
  ...xrImportsEn,
  ...xrLibraryEn,
  ...xrEntryEn,
  ...xrAccountEn,
  ...xrStudyAreaEn,
  ...xrGaps1En,
  ...xrGaps2En,
  ...xrGaps3En,
  ...xrGaps4En,
  ...xrGaps5En,
  ...xrGaps6En,
  ...xrGaps7En,
  ...xrParityEn,
  ...xrClosingEn,
} as const;
