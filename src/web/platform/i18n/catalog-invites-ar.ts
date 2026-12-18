import type { invitesEn } from './catalog-invites-en.js';

/** Strings of shared study libraries (M43, DEC-51); same keys as catalog-invites-en.ts. */
export const invitesAr: Record<keyof typeof invitesEn, string> = {
  'invites.link': 'ذاكر مع غيرك',
  'invites.title': 'ذاكر مع غيرك',
  'invites.intro':
    'ادعُ شخصاً ببريده ليذاكر من بعض بنوكك للقراءة فقط. يذاكر بسجله الخاص، ولا يرى ملفاتك ولا ملاحظاتك ولا تعديلاتك.',
  'invites.email': 'بريده',
  'invites.banks': 'البنوك التي يذاكرها',
  'invites.days': 'مدة الدعوة بالأيام',
  'invites.send': 'أرسل الدعوة',
  'invites.sent': 'دعوات أرسلتها',
  'invites.received': 'دعوات إليك',
  'invites.none': 'لا شيء هنا بعد.',
  'invites.from': 'من {name}',
  'invites.until': 'حتى {date}',
  'invites.accept': 'اقبل',
  'invites.decline': 'اعتذر',
  'invites.revoke': 'اسحب الدعوة',
  'invites.revoke.confirm': 'اسحبها الآن',
  'invites.status.pending': 'بانتظار الرد',
  'invites.status.active': 'سارية',
  'invites.status.declined': 'اعتُذر عنها',
  'invites.status.revoked': 'مسحوبة',
  'invites.status.expired': 'منتهية',
  'invites.own_email': 'هذا بريدك أنت.',
  'study.library': 'المكتبة',
  'study.library.own': 'مكتبتي',
  'study.library.of': 'مكتبة {name}',
};
