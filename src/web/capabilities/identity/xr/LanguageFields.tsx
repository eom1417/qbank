import type { Locale } from '../../../../contracts/identity.js';
import { Segmented } from '../../../design-system/components/xr/core/Segmented.js';
import { useI18n } from '../../../platform/i18n/i18n.js';

const LANGUAGES = [
  { value: 'en' as const, label: 'English' },
  { value: 'ar' as const, label: 'العربية' },
];
const FACES = [
  { value: 'plex' as const, label: 'IBM Plex Sans Arabic' },
  { value: 'noto' as const, label: 'Noto Sans Arabic' },
];

/** The interface language and its Arabic typeface, kept in this browser and shown at once. */
export function LanguageFields({ onLocale }: { onLocale?(locale: Locale): void }) {
  const { t, locale, setLocale, arabicFace, setArabicFace } = useI18n();
  const choose = (next: Locale) => {
    setLocale(next);
    onLocale?.(next);
  };
  return (
    <>
      <span className="x-field-label">{t('xr.auth.language')}</span>
      <Segmented
        label={t('xr.auth.language')}
        stretch={true}
        value={locale}
        segments={LANGUAGES}
        onChange={choose}
      />
      <span className="x-field-label">{t('xr.auth.arabicFace')}</span>
      <Segmented
        label={t('xr.auth.arabicFace')}
        stretch={true}
        value={arabicFace}
        segments={FACES}
        onChange={setArabicFace}
      />
    </>
  );
}
