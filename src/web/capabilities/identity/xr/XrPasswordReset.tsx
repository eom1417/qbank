import { useState } from 'react';
import { useLocation } from 'react-router';
import { z } from 'zod';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { CircleCheck, Mail } from '../../../design-system/components/xr/core/icons.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { apiRequest } from '../../../platform/api/client.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { useModeCopy } from '../mode-copy.js';
import { emailProblem, newPasswordProblem } from './auth-checks.js';
import { AuthFrame, EmailInput, FormError } from './AuthFrame.js';
import { useAuthForm } from './use-auth-form.js';

/**
 * Asks for a reset link (S-02). The answer never says whether the e-mail has an account. On a
 * server nothing is e-mailed (DEC-28): the words say the request goes to its operator.
 */
export function XrForgotPassword() {
  const { t } = useI18n();
  const copy = useModeCopy();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const form = useAuthForm({ email: emailProblem(email) }, async () => {
    await apiRequest('POST', '/api/auth/password-reset/request', z.null(), { email });
    setSent(true);
  });
  return (
    <AuthFrame title={t('xr.auth.reset')} current="reset">
      <p className="x-hint">{copy('auth.forgot.intro')}</p>
      {sent ? (
        <Callout icon={Mail}>{copy('auth.forgot.sent')}</Callout>
      ) : (
        <form className="x-form" onSubmit={form.submit} noValidate>
          <EmailInput value={email} error={form.fieldError('email')} onChange={setEmail} />
          <FormError error={form.error} />
          <Button type="submit" variant="primary" disabled={form.busy}>
            {t('xr.auth.sendLink')}
          </Button>
        </form>
      )}
    </AuthFrame>
  );
}

/** The token arrives in the URL fragment, so it never reaches server logs or Referer headers. */
const tokenFromHash = (hash: string) => new URLSearchParams(hash.replace(/^#/, '')).get('token');

function NewPasswordForm({ token, onDone }: { token: string; onDone(): void }) {
  const { t } = useI18n();
  const [password, setPassword] = useState('');
  const form = useAuthForm({ password: newPasswordProblem(password) }, async () => {
    await apiRequest('POST', '/api/auth/password-reset/confirm', z.null(), { token, password });
    onDone();
  });
  const passwordError = form.fieldError('password');
  return (
    <form className="x-form" onSubmit={form.submit} noValidate>
      <TextField
        type="password"
        autoComplete="new-password"
        label={t('settings.password.new')}
        hint={t('auth.field.passwordHint')}
        value={password}
        error={passwordError && t(passwordError)}
        onChange={setPassword}
      />
      <FormError error={form.error} />
      <Button type="submit" variant="primary" disabled={form.busy}>
        {t('auth.reset.submit')}
      </Button>
    </form>
  );
}

/** The page a reset link opens: a new password, once; then the way back to sign in. */
export function XrResetPassword() {
  const { t } = useI18n();
  const token = tokenFromHash(useLocation().hash);
  const [done, setDone] = useState(false);
  let body = <NewPasswordForm token={token ?? ''} onDone={() => setDone(true)} />;
  if (done) body = <Callout icon={CircleCheck}>{t('auth.reset.done')}</Callout>;
  else if (!token)
    body = (
      <p className="x-field-error" role="alert">
        {t('auth.reset.missingToken')}
      </p>
    );
  return (
    <AuthFrame title={t('auth.reset.title')} current={null}>
      {body}
    </AuthFrame>
  );
}
