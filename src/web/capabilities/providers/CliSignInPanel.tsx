import type { CliProvider, InstanceConfig, ProviderView } from '../../../contracts/providers.js';
import {
  Button,
  ConfirmButton,
  MutedText,
  Stack,
  Subtitle,
  TextField,
} from '../../design-system/index.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { cliOf, useCliLogin, useCliSignOut, type CliLogin } from './cli-login.js';
import { CliLoginSteps } from './CliLoginSteps.js';
import { useMethodChoice, useTyped } from './use-typed.js';

/** An API key, typed once and sent straight to the CLI; QBank never shows or keeps it. */
function ApiKeyForm({ flow }: { flow: CliLogin }) {
  const { t } = useI18n();
  const key = useTyped((value) => flow.start('codex.apiKey', value));
  return (
    <Stack>
      <TextField
        type="password"
        autoComplete="off"
        label={t('cliLogin.apiKey')}
        value={key.value}
        onChange={(event) => key.setValue(event.target.value)}
      />
      <Button disabled={!key.ready} onClick={key.send}>
        {t('cliLogin.saveKey')}
      </Button>
    </Stack>
  );
}

function Methods({ cli, flow }: { cli: CliProvider; flow: CliLogin }) {
  const { t } = useI18n();
  const choice = useMethodChoice(flow, cli);
  if (choice.keyForm) return <ApiKeyForm flow={flow} />;
  return (
    <Stack>
      {choice.ways.map((way) => (
        <Stack key={way.method}>
          <Button variant={way.weight} onClick={way.choose}>
            {t(`cliLogin.method.${way.method}`)}
          </Button>
          <MutedText>{t(`cliLogin.method.${way.method}.hint`)}</MutedText>
        </Stack>
      ))}
    </Stack>
  );
}

/** Signing in from any device through the provider's own CLI, and signing out again. */
export function CliSignInPanel(props: {
  provider: ProviderView;
  config: InstanceConfig | undefined;
  onError(error: unknown): void;
}) {
  const { t } = useI18n();
  const { provider, onError } = props;
  const flow = useCliLogin(provider.instanceId, onError);
  const signOut = useCliSignOut(provider.instanceId);
  const cli = cliOf(provider, props.config);
  if (!cli || !provider.installed) return null;
  if (flow.login) return <CliLoginSteps login={flow.login} flow={flow} />;
  if (provider.auth.status === 'authenticated')
    return (
      <ConfirmButton
        label={t('cliLogin.signOut')}
        confirmLabel={t('cliLogin.signOut.confirm')}
        busy={signOut.busy}
        onConfirm={() => void signOut.run(cli)}
      />
    );
  return (
    <Stack>
      <Subtitle>{t('cliLogin.title')}</Subtitle>
      <MutedText>{t('cliLogin.lead')}</MutedText>
      <Methods cli={cli} flow={flow} />
    </Stack>
  );
}
