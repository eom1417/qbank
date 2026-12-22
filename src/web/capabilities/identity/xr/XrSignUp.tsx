import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { SignUpRequest } from '../../../../contracts/identity.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Checkbox } from '../../../design-system/components/xr/core/Choice.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { useSession } from '../session.js';
import { emailProblem, neededProblem, newPasswordProblem, termsProblem } from './auth-checks.js';
import { AuthFrame, EmailInput, FormError, XrOperatorLine } from './AuthFrame.js';
import { useAuthForm } from './use-auth-form.js';
import { GoogleWay } from './XrGoogle.js';

/** The terms to accept, with both documents one click away. */
function Terms(props: {
  accepted: boolean;
  error?: MessageKey | undefined;
  onChange(on: boolean): void;
}) {
  const { t } = useI18n();
  return (
    <>
      <Checkbox label={t('auth.field.terms')} checked={props.accepted} onChange={props.onChange} />
      <p className="x-hint">
        <a href="/terms">{t('auth.signUp.readTerms')}</a> ·{' '}
        <a href="/privacy">{t('auth.signUp.readPrivacy')}</a>
      </p>
      {props.error && (
        <p className="x-field-error" role="alert">
          {t(props.error)}
        </p>
      )}
    </>
  );
}

/** Google-only server (DEC-42): the button stays off until the terms are accepted. */
function GoogleSignUp() {
  const { t } = useI18n();
  const [accepted, setAccepted] = useState(false);
  return (
    <div className="x-form">
      <p className="x-hint">{t('auth.google.signUpHint')}</p>
      <Terms accepted={accepted} onChange={setAccepted} />
      <GoogleWay acceptTerms={true} disabled={!accepted} />
    </div>
  );
}

function usePasswordSignUp() {
  const { locale } = useI18n();
  const { signUp } = useSession();
  const navigate = useNavigate();
  const [fields, setFields] = useState({ displayName: '', email: '', password: '', terms: false });
  const problems = {
    displayName: neededProblem(fields.displayName),
    email: emailProblem(fields.email),
    password: newPasswordProblem(fields.password),
    acceptTerms: termsProblem(fields.terms),
  };
  const form = useAuthForm(problems, async () => {
    const { terms, ...rest } = fields;
    // Sent as-is so the server, not the browser, enforces consent.
    await signUp({ ...rest, locale, acceptTerms: terms as SignUpRequest['acceptTerms'] });
    void navigate('/welcome', { replace: true });
  });
  const set = (patch: Partial<typeof fields>) => setFields({ ...fields, ...patch });
  return { fields, set, form };
}

/** Name, e-mail, password and the terms; a new account goes on to its first-time setup. */
function PasswordSignUp() {
  const { t } = useI18n();
  const { fields, set, form } = usePasswordSignUp();
  const shown = (field: string) => {
    const key = form.fieldError(field);
    return key && t(key);
  };
  return (
    <form className="x-form" onSubmit={form.submit} noValidate>
      <TextField
        autoComplete="name"
        label={t('auth.field.displayName')}
        value={fields.displayName}
        error={shown('displayName')}
        onChange={(displayName) => set({ displayName })}
      />
      <EmailInput
        value={fields.email}
        error={form.fieldError('email')}
        onChange={(email) => set({ email })}
      />
      <TextField
        type="password"
        autoComplete="new-password"
        label={t('xr.auth.password')}
        hint={t('auth.field.passwordHint')}
        value={fields.password}
        error={shown('password')}
        onChange={(password) => set({ password })}
      />
      <Terms
        accepted={fields.terms}
        error={form.fieldError('acceptTerms')}
        onChange={(terms) => set({ terms })}
      />
      <FormError error={form.error} />
      <Button type="submit" variant="primary" disabled={form.busy}>
        {t('xr.auth.signUp')}
      </Button>
    </form>
  );
}

/** Create account (S-02): a private library, or on a Google-only server the Google button. */
export function XrSignUp() {
  const { t } = useI18n();
  const { signInMethod } = useSession();
  return (
    <AuthFrame title={t('xr.auth.signUp')} current="up">
      <XrOperatorLine />
      {signInMethod === 'google' ? <GoogleSignUp /> : <PasswordSignUp />}
    </AuthFrame>
  );
}
