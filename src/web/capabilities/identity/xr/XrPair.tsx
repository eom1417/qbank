import { useState } from 'react';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { useSession } from '../session.js';
import { neededProblem } from './auth-checks.js';
import { AuthFrame, FormError } from './AuthFrame.js';
import { useAuthForm } from './use-auth-form.js';

/** Local mode (DEC-31, S-02 «pair»): a browser that is not this computer enters the install's code. */
export function XrPair() {
  const { t } = useI18n();
  const { pair } = useSession();
  const [code, setCode] = useState('');
  const form = useAuthForm({ code: neededProblem(code) }, () => pair(code.trim()));
  const codeError = form.fieldError('code');
  return (
    <AuthFrame title={t('local.pair.title')} current={null}>
      <p className="x-hint">{t('local.pair.lead')}</p>
      <form className="x-form" onSubmit={form.submit} noValidate>
        <TextField
          autoComplete="off"
          label={t('local.pair.code')}
          value={code}
          error={codeError && t(codeError)}
          onChange={setCode}
        />
        <FormError error={form.error} />
        <Button type="submit" variant="primary" disabled={form.busy}>
          {t('local.pair.submit')}
        </Button>
      </form>
    </AuthFrame>
  );
}
