import type { AuthStateView, ProviderView } from '../../../../contracts/providers.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { InlineStatus } from '../../../design-system/components/xr/core/Feedback.js';
import { ArrowRight } from '../../../design-system/components/xr/core/icons.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { fieldInput, useSignIn, type SignIn } from '../use-sign-in.js';
import { useFieldValues, useTyped } from '../use-typed.js';
import { TypedEntry } from './TypedEntry.js';

type Interaction = NonNullable<AuthStateView['interaction']>;
type Credentials = Extract<Interaction, { type: 'credentials' }>;

/** A page of the provider's, opened in a new tab (never with access to this one). */
export function OpenPage({ url, label }: { url: string; label: string }) {
  const open = () => window.open(url, '_blank', 'noopener,noreferrer');
  return (
    <div className="x-actions">
      <Button size="compact" trailingIcon={ArrowRight} onClick={open}>
        {label}
      </Button>
    </div>
  );
}

/** A browser sign-in: open the page, then paste back where it ended (QBank is not on 127.0.0.1). */
function BrowserStep({ url, signIn }: { url: string; signIn: SignIn }) {
  const { t } = useI18n();
  const typed = useTyped(signIn.complete);
  return (
    <div className="x-form">
      <OpenPage url={url} label={t('signIn.open')} />
      <TypedEntry typed={typed} label={t('signIn.callback')} action={t('signIn.complete')} />
    </div>
  );
}

/** Fields the provider asks for (an API key, an account id), sent once and never shown again. */
function CredentialsStep({ interaction, signIn }: { interaction: Credentials; signIn: SignIn }) {
  const { t } = useI18n();
  const fields = useFieldValues();
  const send = () => void signIn.respond(interaction.id, fields.values);
  const inputs = interaction.fields.map((f) => {
    const input = fieldInput(f);
    return (
      <TextField
        key={f.name}
        label={input.label}
        type={input.type}
        autoComplete={input.autoComplete}
        value={fields.valueOf(f.name)}
        onChange={(v) => fields.set(f.name, v)}
      />
    );
  });
  return (
    <div className="x-form">
      {inputs}
      <div className="x-actions">
        <Button variant="primary" onClick={send}>
          {t('signIn.submit')}
        </Button>
      </div>
    </div>
  );
}

/** What the current step of a sign-in asks of the owner. */
function Step({ interaction, signIn }: { interaction: Interaction; signIn: SignIn }) {
  const { t } = useI18n();
  if (interaction.type === 'browser') return <BrowserStep url={interaction.url} signIn={signIn} />;
  if (interaction.type === 'credentials')
    return <CredentialsStep interaction={interaction} signIn={signIn} />;
  if (interaction.type === 'terminal') return <pre className="x-code">{interaction.output}</pre>;
  return (
    <div className="x-form">
      <p className="x-hint">{t('signIn.code')}</p>
      <p className="x-code">
        <bdi>{interaction.userCode}</bdi>
      </p>
      <OpenPage url={interaction.url} label={t('signIn.open')} />
    </div>
  );
}

/** Other ways to sign in, and the way out of this one. */
function FlowButtons({ flow, signIn }: { flow: AuthStateView; signIn: SignIn }) {
  const { t } = useI18n();
  const others = (flow.methods ?? []).slice(1);
  const stop = () => void (flow.phase === 'failed' ? signIn.close() : signIn.cancel());
  return (
    <div className="x-actions">
      {others.map((method) => (
        <Button key={method.id} size="compact" onClick={() => void signIn.start(method.id)}>
          {method.name}
        </Button>
      ))}
      <Button size="compact" variant="quiet" onClick={stop}>
        {t('signIn.cancel')}
      </Button>
    </div>
  );
}

/** Where a started sign-in stands: its message or failure, the step it asks for, the way out. */
function Flow({ flow, signIn }: { flow: AuthStateView; signIn: SignIn }) {
  const { t } = useI18n();
  if (flow.phase === 'succeeded')
    return <InlineStatus tone="quiet">{t('signIn.succeeded')}</InlineStatus>;
  const failed = flow.phase === 'failed';
  return (
    <div className="x-form">
      {flow.message && !failed && <p className="x-hint">{flow.message}</p>}
      {failed && <InlineStatus tone="danger">{flow.message ?? t('signIn.waiting')}</InlineStatus>}
      {flow.interaction ? (
        <Step interaction={flow.interaction} signIn={signIn} />
      ) : (
        <p className="x-hint">{t('signIn.waiting')}</p>
      )}
      <FlowButtons flow={flow} signIn={signIn} />
    </div>
  );
}

/** Signing in to a subscription through the kit (ChatGPT, Google, keys for others). */
export function KitSignIn(props: { provider: ProviderView; onError(error: unknown): void }) {
  const { t } = useI18n();
  const { provider } = props;
  const signIn = useSignIn(provider.instanceId, props.onError);
  const canStart = provider.setup?.canAuthenticate && provider.auth.status !== 'authenticated';
  if (signIn.flow) return <Flow flow={signIn.flow} signIn={signIn} />;
  if (!canStart) return null;
  return (
    <div className="x-actions">
      <Button variant="primary" onClick={() => void signIn.start()}>
        {t('providers.signIn')}
      </Button>
    </div>
  );
}
