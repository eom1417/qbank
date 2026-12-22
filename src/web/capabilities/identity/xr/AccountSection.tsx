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

/** The name others see (UI-25), saved to the account when the learner saves it. */
function NameForm({ saved }: { saved: string }) {
  const { t } = useI18n();
  const { updateAccount } = useSession();
  const [name, setName] = useState(saved);
  const [done, setDone] = useState(false);
  const save = useAction(async () => {
    setDone(false);
    await updateAccount({ displayName: name.trim() });
    setDone(true);
  });
  const error = save.fieldErrors['displayName'];
  const unchanged = !name.trim() || name.trim() === saved;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void save.run();
  };
  return (
    <form className="x-form" onSubmit={submit} noValidate>
      <TextField
        label={t('xr.settings.name')}
        value={name}
        error={error && t(error)}
        onChange={(next) => (setName(next), setDone(false))}
      />
      <div className="x-actions">
        <Button type="submit" disabled={save.busy || unchanged}>
          {t('settings.save')}
        </Button>
        {done && (
          <InlineStatus tone="quiet" icon={Check}>
            {t('settings.saved')}
          </InlineStatus>
        )}
        {save.error && <InlineStatus tone="danger">{t(save.error)}</InlineStatus>}
      </div>
    </form>
  );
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

/**
 * Who is signed in and their name, signing out (accounts only), and the password where there is
 * one; a Google-only server has none to change (DEC-42).
 */
export function AccountSection() {
  const { t } = useI18n();
  const { state, mode, signInMethod, signOut } = useSession();
  if (state.status !== 'signed-in') return null;
  const { account } = state;
  return (
    <PageSection title={t('xr.settings.account')}>
      <NameForm saved={account.displayName} />
      <dl className="x-form">
        <dt className="x-field-label">{t('xr.settings.email')}</dt>
        <dd>
          <bdi>{account.email}</bdi>
        </dd>
      </dl>
      {signInMethod === 'google' && <p className="x-hint">{t('xr.gaps6.google')}</p>}
      {mode === 'accounts' && (
        <Button icon={LogOut} onClick={() => void signOut()}>
          {t('xr.signOut')}
        </Button>
      )}
      {mode === 'accounts' && signInMethod === 'password' && <PasswordForm />}
    </PageSection>
  );
}
