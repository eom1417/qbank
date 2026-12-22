import { Badge, Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { Sparkles } from '../../../design-system/components/xr/core/icons.js';
import { SelectField } from '../../../design-system/components/xr/core/Inputs.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useL, type L } from '../../l10n.js';
import { change, providerName, useDb, type ProviderStatus } from '../../sim/db.js';
import type { Capability } from '../../sim/data-imports.js';
import { CapabilitySwitches } from '../imports/CapabilitySwitches.js';

const STATUS: Record<ProviderStatus, [string, string, 'success' | 'warning' | 'danger']> = {
  connected: ['Connected', 'متصل', 'success'],
  'needs-sign-in': ['Needs sign-in', 'يحتاج تسجيل دخول', 'warning'],
  error: ['Not reachable', 'غير متاح', 'danger'],
};

const statusBadge = (s: ProviderStatus, l: L) => {
  const [en, ar, tone] = STATUS[s];
  return <Badge tone={tone}>{l(en, ar)}</Badge>;
};

const setCapability = (c: Capability, on: boolean) =>
  change((d) => ({ ...d, ai: { ...d.ai, capabilities: { ...d.ai.capabilities, [c]: on } } }));

const setProvider = (id: string) =>
  change((d) => ({ ...d, ai: { ...d.ai, provider: id || null } }));

function ProviderNote({ status }: { status: ProviderStatus }) {
  const l = useL();
  const notes: Record<ProviderStatus, string> = {
    connected: l('Ready. Turn on only what you want to use.', 'جاهز. فعّل فقط ما تريد استخدامه.'),
    'needs-sign-in': l(
      'Sign in with the provider to use it. Capabilities stay unavailable until then.',
      'سجّل الدخول لدى المزوّد لاستخدامه. تبقى القدرات غير متاحة حتى ذلك.',
    ),
    error: l(
      'The provider did not answer. Nothing was sent. Try again later or choose another.',
      'لم يستجب المزوّد. لم يُرسل شيء. أعد المحاولة لاحقًا أو اختر غيره.',
    ),
  };
  return (
    <p className="proto-actions">
      {statusBadge(status, l)}
      <span className="proto-hint">{notes[status]}</span>
    </p>
  );
}

/** Provider and capabilities: optional, off by default, each capability on its own (DEC-48/54). */
export function AiSettings() {
  const l = useL();
  const d = useDb();
  const name = providerName(d.ai);
  const options = [
    { value: '', label: l('No provider', 'بلا مزوّد') },
    ...d.ai.providers.map((p) => ({
      value: p.id,
      label: p.name,
    })),
  ];
  const chosen = d.ai.providers.find((p) => p.id === d.ai.provider);
  return (
    <PageSection title={l('AI', 'الذكاء الاصطناعي')}>
      <Callout icon={Sparkles}>
        {l(
          'AI is optional. Choosing a provider turns nothing on; each capability below is off until you turn it on, and says what it sends. Providers here are simulated; no real calls are made.',
          'الذكاء الاصطناعي اختياري. اختيار مزوّد لا يفعّل شيئًا؛ كل قدرة أدناه متوقفة حتى تفعّلها، وتذكر ما ترسله. المزوّدون هنا محاكاة ولا تُجرى استدعاءات حقيقية.',
        )}
      </Callout>
      <div className="proto-form">
        <SelectField
          label={l('Provider', 'المزوّد')}
          value={d.ai.provider ?? ''}
          options={options}
          onChange={setProvider}
        />
        {chosen && <ProviderNote status={chosen.status} />}
        <CapabilitySwitches
          available={name !== null}
          isOn={(c) => d.ai.capabilities[c]}
          onToggle={setCapability}
        />
      </div>
    </PageSection>
  );
}
