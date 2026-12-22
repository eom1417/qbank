import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { Segmented } from '../../../design-system/components/xr/core/Segmented.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { useOperatorFill } from '../mode-copy.js';
import { useSession } from '../session.js';

type Way = 'in' | 'up' | 'reset';

const WAYS: Record<Way, { path: string; label: MessageKey }> = {
  in: { path: '/sign-in', label: 'xr.auth.signIn' },
  up: { path: '/sign-up', label: 'xr.auth.signUp' },
  reset: { path: '/forgot-password', label: 'xr.auth.reset' },
};

/**
 * Links to the other ways in; the current one is left out, and resets only exist with passwords.
 * A local install (DEC-31) has no accounts, so no other way.
 */
function OtherWays({ current }: { current: Way | null }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { mode, signInMethod } = useSession();
  const ways = (Object.keys(WAYS) as Way[]).filter(
    (way) => way !== current && (way !== 'reset' || signInMethod === 'password'),
  );
  if (mode === 'local') return null;
  return (
    <div className="x-actions">
      {ways.map((way) => (
        <Button
          key={way}
          size="compact"
          variant="quiet"
          onClick={() => void navigate(WAYS[way].path)}
        >
          {t(WAYS[way].label)}
        </Button>
      ))}
    </div>
  );
}

/** The interface language, chosen before signing in (kept in this browser). */
function LanguageField() {
  const { t, locale, setLocale } = useI18n();
  return (
    <>
      <span className="x-field-label">{t('xr.auth.language')}</span>
      <Segmented
        label={t('xr.auth.language')}
        stretch={true}
        value={locale}
        segments={[
          { value: 'en', label: t('xr.auth.lang.en') },
          { value: 'ar', label: t('xr.auth.lang.ar') },
        ]}
        onChange={setLocale}
      />
    </>
  );
}

/** The narrow public page every way in shares (S-02): brand, title, form, other ways, language. */
export function AuthFrame(props: { title: string; current: Way | null; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <main className="x-auth">
      <p className="x-shell-brand">{t('app.name')}</p>
      <h1 className="x-page-title">{props.title}</h1>
      {props.children}
      <OtherWays current={props.current} />
      <div className="x-reading">
        <LanguageField />
      </div>
    </main>
  );
}

/** The form's one message from the server; `limited` words the form's own attempt limit. */
export function FormError({ error, limited }: { error: MessageKey | null; limited?: MessageKey }) {
  const { t } = useI18n();
  if (!error) return null;
  const key = error === 'error.too_many_attempts' && limited ? limited : error;
  return (
    <p className="x-field-error" role="alert">
      {t(key)}
    </p>
  );
}

/** The account e-mail input of every way in. */
export function EmailInput(props: {
  value: string;
  error: MessageKey | undefined;
  onChange(value: string): void;
}) {
  const { t } = useI18n();
  return (
    <TextField
      type="email"
      autoComplete="email"
      label={t('xr.auth.email')}
      value={props.value}
      error={props.error && t(props.error)}
      onChange={props.onChange}
    />
  );
}

/** Who runs this server, and where to read what that means for your data (M31, B3). */
export function XrOperatorLine() {
  const { t } = useI18n();
  const { operatorName } = useSession();
  const withOperator = useOperatorFill();
  if (!operatorName) return null;
  return (
    <p className="x-hint">
      {withOperator(t('auth.signUp.operator'))}{' '}
      <a href="/help#privacy">{t('auth.signUp.whereData')}</a>
    </p>
  );
}
