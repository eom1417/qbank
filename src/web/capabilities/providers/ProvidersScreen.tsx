import { Alert, Button, Heading, MutedText, Row, Stack } from '../../design-system/index.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { useModeCopy } from '../identity/mode-copy.js';
import { AddProviderCard } from './AddProviderCard.js';
import { DisclosureNote } from './DisclosureNote.js';
import { ProviderAccessContext } from './access.js';
import { ProviderCard } from './ProviderCard.js';
import { useProvidersPage } from './use-providers-page.js';

/** Every AI provider of this install (the T3 AI Providers Kit, DEC-30), live. */
export function ProvidersScreen() {
  const { t } = useI18n();
  const copy = useModeCopy();
  const { state, access, drivers, entries, error, refreshAll } = useProvidersPage();
  if (state.status === 'loading' || access.status === 'loading')
    return <MutedText>{t('common.loading')}</MutedText>;
  if (state.status === 'error') return <Alert tone="error">{t(state.error)}</Alert>;
  if (access.status === 'error') return <Alert tone="error">{t(access.error)}</Alert>;
  return (
    <ProviderAccessContext.Provider value={access.data}>
      <Stack>
        <Row>
          <Heading>{t('providers.title')}</Heading>
          <Button variant="secondary" busy={refreshAll.busy} onClick={() => void refreshAll.run()}>
            {t('providers.refreshAll')}
          </Button>
        </Row>
        <MutedText>{t('providers.intro')}</MutedText>
        <Alert tone="info">{copy('providers.withoutAi')}</Alert>
        <DisclosureNote />
        {error.text && <Alert tone="error">{error.text}</Alert>}
        {entries.map((entry) => (
          <ProviderCard key={entry.provider.instanceId} {...entry} onError={error.show} />
        ))}
        {!access.data.signIn && <MutedText>{t('providers.readOnly')}</MutedText>}
        {drivers && access.data.signIn && (
          <AddProviderCard drivers={drivers} onError={error.show} />
        )}
      </Stack>
    </ProviderAccessContext.Provider>
  );
}
