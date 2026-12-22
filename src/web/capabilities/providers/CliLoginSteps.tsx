import { useState } from 'react';
import type { CliLoginView } from '../../../contracts/providers.js';
import {
  Alert,
  Button,
  buttonClass,
  CodeText,
  MutedText,
  Row,
  Stack,
  TextField,
} from '../../design-system/index.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { cliFailure, type CliLogin } from './cli-login.js';
import { useTyped } from './use-typed.js';

/** The code to type on the provider's page, large, with a copy button. */
function DeviceCode({ code }: { code: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  return (
    <Stack>
      <MutedText>{t('cliLogin.enterCode')}</MutedText>
      <Row>
        <CodeText>{code}</CodeText>
        <Button
          variant="ghost"
          onClick={() => void navigator.clipboard.writeText(code).then(() => setCopied(true))}
        >
          {t(copied ? 'support.copied' : 'cliLogin.copy')}
        </Button>
      </Row>
    </Stack>
  );
}

/** The code the provider's page shows after approval, pasted back here. */
function PasteCode({ id, flow }: { id: string; flow: CliLogin }) {
  const { t } = useI18n();
  const code = useTyped((value) => flow.sendCode(id, value));
  return (
    <Stack>
      <TextField
        label={t('cliLogin.pasteCode')}
        hint={t('cliLogin.pasteHint')}
        value={code.value}
        autoComplete="off"
        onChange={(event) => code.setValue(event.target.value)}
      />
      <Button disabled={!code.ready} onClick={code.send}>
        {t('cliLogin.confirm')}
      </Button>
    </Stack>
  );
}

function Waiting({ login, flow }: { login: CliLoginView; flow: CliLogin }) {
  const { t } = useI18n();
  if (login.status === 'starting') return <MutedText>{t('cliLogin.preparing')}</MutedText>;
  if (login.status === 'verifying') return <MutedText>{t('cliLogin.verifying')}</MutedText>;
  return (
    <Stack>
      {login.link && (
        <a className={buttonClass()} href={login.link} target="_blank" rel="noreferrer noopener">
          {t('cliLogin.open')}
        </a>
      )}
      {login.userCode && <DeviceCode code={login.userCode} />}
      {login.needsCode ? (
        <PasteCode id={login.id} flow={flow} />
      ) : (
        <MutedText>{t('cliLogin.waiting')}</MutedText>
      )}
    </Stack>
  );
}

/** A sign-in under way, or how it ended, with a way out either way. */
export function CliLoginSteps({ login, flow }: { login: CliLoginView; flow: CliLogin }) {
  const { t } = useI18n();
  if (login.status === 'done') return <Alert tone="success">{t('cliLogin.done')}</Alert>;
  if (!flow.active) {
    const failure = cliFailure(login);
    return (
      <Stack>
        <Alert tone="error">{'key' in failure ? t(failure.key) : failure.text}</Alert>
        <Button variant="secondary" onClick={flow.close}>
          {t('cliLogin.again')}
        </Button>
      </Stack>
    );
  }
  return (
    <Stack>
      <Waiting login={login} flow={flow} />
      <Button variant="ghost" onClick={() => void flow.cancel(login.id)}>
        {t('signIn.cancel')}
      </Button>
    </Stack>
  );
}
