import { useState } from 'react';
import type {
  CliLoginView,
  CliProvider,
  InstanceConfig,
  ProviderView,
} from '../../../../contracts/providers.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { ConfirmDialog } from '../../../design-system/components/xr/core/Confirm.js';
import { InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { Copy } from '../../../design-system/components/xr/core/icons.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { cliFailure, cliOf, useCliLogin, useCliSignOut, type CliLogin } from '../cli-login.js';
import { useMethodChoice, useTyped } from '../use-typed.js';
import { OpenPage } from './KitSignIn.js';
import { TypedEntry } from './TypedEntry.js';

/** The ways this provider signs in, the recommended one first, each with what it costs. */
function Methods({ cli, flow }: { cli: CliProvider; flow: CliLogin }) {
  const { t } = useI18n();
  const choice = useMethodChoice(flow, cli);
  const ways = choice.ways.map(({ method, weight, choose }) => (
    <div key={method} className="x-form">
      <div className="x-actions">
        <Button variant={weight} onClick={choose}>
          {t(`cliLogin.method.${method}`)}
        </Button>
      </div>
      <p className="x-hint">{t(`cliLogin.method.${method}.hint`)}</p>
    </div>
  ));
  return choice.keyForm ? <ApiKey flow={flow} /> : ways;
}

/** An API key, typed once and sent straight to the CLI; QBank never shows or keeps it. */
function ApiKey({ flow }: { flow: CliLogin }) {
  const { t } = useI18n();
  const typed = useTyped((key) => flow.start('codex.apiKey', key));
  return (
    <div className="x-form">
      <TypedEntry
        typed={typed}
        label={t('cliLogin.apiKey')}
        action={t('cliLogin.saveKey')}
        secret={true}
      />
    </div>
  );
}

/** The code the provider's page shows after approval, pasted back here. */
function PasteCode({ login, flow }: { login: CliLoginView; flow: CliLogin }) {
  const { t } = useI18n();
  const typed = useTyped((code) => flow.sendCode(login.id, code));
  return (
    <TypedEntry
      typed={typed}
      label={t('cliLogin.pasteCode')}
      hint={t('cliLogin.pasteHint')}
      action={t('cliLogin.confirm')}
    />
  );
}

/** A sign-in under way: the page to open, the code to type there, the code to paste back. */
function Waiting({ login, flow }: { login: CliLoginView; flow: CliLogin }) {
  const { t } = useI18n();
  const copy = (code: string) => void navigator.clipboard.writeText(code);
  if (login.status === 'starting') return <p className="x-hint">{t('cliLogin.preparing')}</p>;
  if (login.status === 'verifying') return <p className="x-hint">{t('cliLogin.verifying')}</p>;
  const code = login.userCode;
  return (
    <>
      {login.link && <OpenPage url={login.link} label={t('cliLogin.open')} />}
      {code && <p className="x-hint">{t('cliLogin.enterCode')}</p>}
      {code && <p className="x-code">{code}</p>}
      {code && (
        <Button size="compact" icon={Copy} onClick={() => copy(code)}>
          {t('cliLogin.copy')}
        </Button>
      )}
      {login.needsCode ? (
        <PasteCode login={login} flow={flow} />
      ) : (
        <p className="x-hint">{t('cliLogin.waiting')}</p>
      )}
    </>
  );
}

/** A sign-in under way, or how it ended, with a way out either way. */
function Steps({ login, flow }: { login: CliLoginView; flow: CliLogin }) {
  const { t } = useI18n();
  if (login.status === 'done')
    return <InlineStatus tone="quiet">{t('cliLogin.done')}</InlineStatus>;
  const failure = flow.active ? null : cliFailure(login);
  const stop = () => (failure ? flow.close() : void flow.cancel(login.id));
  return (
    <div className="x-form">
      {failure && (
        <InlineStatus tone="danger">
          {'key' in failure ? t(failure.key) : failure.text}
        </InlineStatus>
      )}
      {!failure && <Waiting login={login} flow={flow} />}
      <div className="x-actions">
        <Button size="compact" variant="quiet" onClick={stop}>
          {t(failure ? 'cliLogin.again' : 'signIn.cancel')}
        </Button>
      </div>
    </div>
  );
}

function SignOut({ cli, instanceId }: { cli: CliProvider; instanceId: string }) {
  const { t } = useI18n();
  const signOut = useCliSignOut(instanceId);
  const [asking, setAsking] = useState(false);
  return (
    <div className="x-actions">
      <Button size="compact" disabled={signOut.busy} onClick={() => setAsking(true)}>
        {t('cliLogin.signOut')}
      </Button>
      <ConfirmDialog
        open={asking}
        title={t('cliLogin.signOut.confirm')}
        confirm={t('cliLogin.signOut')}
        cancel={t('xr.providers.keep')}
        onConfirm={() => void signOut.run(cli)}
        onClose={() => setAsking(false)}
      >
        <p>{t('xr.providers.signOut.body')}</p>
      </ConfirmDialog>
    </div>
  );
}

/** Signing in from any device through the provider's own CLI, and signing out again. */
export function CliSignIn(props: {
  provider: ProviderView;
  config: InstanceConfig | undefined;
  onError(error: unknown): void;
}) {
  const { t } = useI18n();
  const { provider } = props;
  const flow = useCliLogin(provider.instanceId, props.onError);
  const cli = cliOf(provider, props.config);
  if (!cli || !provider.installed) return null;
  if (flow.login) return <Steps login={flow.login} flow={flow} />;
  if (provider.auth.status === 'authenticated')
    return <SignOut cli={cli} instanceId={provider.instanceId} />;
  return (
    <div className="x-form">
      <h3 className="x-section-title">{t('cliLogin.title')}</h3>
      <p className="x-hint">{t('cliLogin.lead')}</p>
      <Methods cli={cli} flow={flow} />
    </div>
  );
}
