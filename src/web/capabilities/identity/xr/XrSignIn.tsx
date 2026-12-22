import { useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { useSession } from '../session.js';
import { emailProblem, neededProblem } from './auth-checks.js';
import { AuthFrame, EmailInput, FormError, XrOperatorLine } from './AuthFrame.js';
import { useAuthForm } from './use-auth-form.js';
import { GoogleWay } from './XrGoogle.js';

/** E-mail and password; the server answers wrong details with one message that names neither. */
function PasswordSignIn() {
  const { t } = useI18n();
  const { signIn } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const form = useAuthForm({ email: emailProblem(email), password: neededProblem(password) }, () =>
    signIn({ email, password }),
  );
  const passwordError = form.fieldError('password');
  return (
    <form className="x-form" onSubmit={form.submit} noValidate>
      <EmailInput value={email} error={form.fieldError('email')} onChange={setEmail} />
      <TextField
        type="password"
        autoComplete="current-password"
        label={t('xr.auth.password')}
        value={password}
        error={passwordError && t(passwordError)}
        onChange={setPassword}
      />
      <FormError error={form.error} limited="xr.auth.refused" />
      <Button type="submit" variant="primary" disabled={form.busy}>
        {t('xr.auth.signIn')}
      </Button>
    </form>
  );
}

/** Sign in (S-02): e-mail and password, or on a Google-only server the Google button (DEC-42). */
export function XrSignIn() {
  const { t } = useI18n();
  const { signInMethod } = useSession();
  return (
    <AuthFrame title={t('xr.auth.signIn')} current="in">
      {signInMethod === 'google' ? (
        <>
          <XrOperatorLine />
          <GoogleWay acceptTerms={false} />
        </>
      ) : (
        <PasswordSignIn />
      )}
    </AuthFrame>
  );
}
