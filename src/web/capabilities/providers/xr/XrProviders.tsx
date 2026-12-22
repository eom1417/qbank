import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import {
  ArrowLeft,
  Info,
  Plus,
  RotateCcw,
  Sparkles,
  TriangleExclamationPoint,
} from '../../../design-system/components/xr/core/icons.js';
import { PageHeader } from '../../../design-system/components/xr/shell/AppShell.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { useModeCopy } from '../../identity/mode-copy.js';
import { Problem } from '../../library/xr/Problem.js';
import { ProviderAccessContext } from '../access.js';
import { useProvidersPage } from '../use-providers-page.js';
import { AddProvider } from './AddProvider.js';
import { ProviderSection } from './ProviderSection.js';

type Page = ReturnType<typeof useProvidersPage>;

/** AI is optional; what a task sends and to whom is said before any of it (FR-20-003). */
function Notices({ failure }: { failure: string | null }) {
  const { t } = useI18n();
  const copy = useModeCopy();
  return (
    <>
      <Callout icon={Sparkles}>
        <p>{copy('providers.withoutAi')}</p>
        <p>{t('xr.ai.about')}</p>
      </Callout>
      <Callout icon={Info}>
        <p>{t('ai.disclosure.body')}</p>
        <p>{t('ai.disclosure.external')}</p>
      </Callout>
      {failure && (
        <Callout icon={TriangleExclamationPoint} tone="warning">
          {failure}
        </Callout>
      )}
    </>
  );
}

function HeaderActions({ page, onAdd }: { page: Page; onAdd: (() => void) | null }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  return (
    <>
      <Button icon={ArrowLeft} onClick={() => void navigate('/settings?section=ai')}>
        {t('xr.providers.back')}
      </Button>
      <Button
        icon={RotateCcw}
        disabled={page.refreshAll.busy}
        onClick={() => void page.refreshAll.run()}
      >
        {t('providers.refreshAll')}
      </Button>
      {onAdd && (
        <Button variant="primary" icon={Plus} onClick={onAdd}>
          {t('add.title')}
        </Button>
      )}
    </>
  );
}

function Providers({ page }: { page: Page }) {
  const { entries, error } = page;
  return entries.map((entry) => (
    <ProviderSection key={entry.provider.instanceId} {...entry} onError={error.show} />
  ));
}

/** What the server would not load; the page waits while either answer is on its way. */
function Pending({ page }: { page: Page }) {
  const { state, access } = page;
  const problem = state.status === 'error' ? state.error : null;
  const refused = problem ?? (access.status === 'error' ? access.error : null);
  return refused ? <Problem error={refused} /> : <div aria-busy="true" />;
}

/**
 * Every AI provider of this install (the T3 AI Providers Kit, DEC-30), kept live. Linking or
 * turning on a provider turns no capability on: each import and action asks for its own.
 * Secrets never come back from the kit; fields for them are write-only.
 */
export function XrProviders() {
  const { t } = useI18n();
  const page = useProvidersPage();
  const [adding, setAdding] = useState(false);
  const { access, drivers, error } = page;
  const ready = page.state.status === 'ready' && access.status === 'ready';
  const signIn = access.status === 'ready' && access.data.signIn;
  const onAdd = signIn && drivers ? () => setAdding(true) : null;
  const header = (
    <PageHeader
      title={t('providers.title')}
      description={t('providers.intro')}
      actions={<HeaderActions page={page} onAdd={onAdd} />}
    />
  );
  if (!ready || access.status !== 'ready')
    return (
      <>
        {header}
        <Pending page={page} />
      </>
    );
  return (
    <ProviderAccessContext.Provider value={access.data}>
      {header}
      <Notices failure={error.text} />
      {!signIn && <p className="x-hint">{t('providers.readOnly')}</p>}
      <Providers page={page} />
      {onAdd && drivers && (
        <AddProvider
          drivers={drivers}
          open={adding}
          onClose={() => setAdding(false)}
          onError={error.show}
        />
      )}
    </ProviderAccessContext.Provider>
  );
}
