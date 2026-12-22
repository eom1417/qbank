import { useState, type FormEvent } from 'react';
import { z } from 'zod';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { Check, LogOut } from '../../../design-system/components/xr/core/icons.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { apiRequest } from '../../../platform/api/client.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { useSession } from '../session.js';

/** The two password fields and the change itself; the fields clear once it is done. */
function usePasswordChange() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [done, setDone] = useState(false);
  const change = useAction(async () => {
    setDone(false);
    const body = { currentPassword: current, newPassword: next };
    await apiRequest('POST', '/api/account/password', z.null(), body);
    setCurrent('');
    setNext('');
    setDone(true);
  });
  return { current, setCurrent, next, setNext, done, change };
}

/** E-mail and password accounts only: the current password, then a new one (UI-25). */
function PasswordForm() {
  const { t } = useI18n();
  const { current, setCurrent, next, setNext, done, change } = usePasswordChange();
  const field = (name: string) => change.fieldErrors[name] && t(change.fieldErrors[name]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void change.run();
  };
  return (
    <form className="x-form" onSubmit={submit} noValidate>
      <TextField
        type="password"
        label={t('settings.password.current')}
        value={current}
        error={field('currentPassword')}
        onChange={setCurrent}
      />
      <TextField
        type="password"
        label={t('settings.password.new')}
        hint={t('auth.field.passwordHint')}
        value={next}
        error={field('newPassword')}
        onChange={setNext}
      />
      <div className="x-actions">
        <Button type="submit" disabled={change.busy || !current || !next}>
          {t('settings.password.submit')}
        </Button>
        {done && (
          <InlineStatus tone="quiet" icon={Check}>
            {t('settings.password.done')}
          </InlineStatus>
        )}
        {change.error && <InlineStatus tone="danger">{t(change.error)}</InlineStatus>}
      </div>
    </form>
  );
}

/** Who is signed in, signing out (accounts only), and the password where there is one. */
export function AccountSection() {
  const { t } = useI18n();
  const { state, mode, signInMethod, signOut } = useSession();
  if (state.status !== 'signed-in') return null;
  const { account } = state;
  return (
    <PageSection title={t('xr.settings.account')}>
      <dl className="x-form">
        <dt className="x-field-label">{t('xr.settings.name')}</dt>
        <dd>
          <bdi>{account.displayName}</bdi>
        </dd>
        <dt className="x-field-label">{t('xr.settings.email')}</dt>
        <dd>
          <bdi>{account.email}</bdi>
        </dd>
      </dl>
      {mode === 'accounts' && (
        <Button icon={LogOut} onClick={() => void signOut()}>
          {t('xr.signOut')}
        </Button>
      )}
      {mode === 'accounts' && signInMethod === 'password' && <PasswordForm />}
    </PageSection>
  );
}
