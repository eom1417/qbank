import { Checkbox } from '../../../design-system/components/xr/core/Choice.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { Clock, ShieldCheck, Sparkles } from '../../../design-system/components/xr/core/icons.js';
import { SelectField, TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { Segmented } from '../../../design-system/components/xr/core/Segmented.js';
import { PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { useL, type L } from '../../l10n.js';
import { providerName, useDb } from '../../sim/db.js';
import type { Capability } from '../../sim/data-imports.js';
import { CapabilitySwitches } from './CapabilitySwitches.js';

export interface ImportConfig {
  bankId: string;
  kind: 'book' | 'notes' | 'exam';
  pages: string;
  rights: boolean;
  capabilities: Capability[];
}

interface Props {
  config: ImportConfig;
  onConfig(next: ImportConfig): void;
}

/** Every capability listed, each off until turned on for this import (DEC-48/54). */
function AiPanel({ config, onConfig }: Props) {
  const l = useL();
  const provider = providerName(useDb().ai);
  const toggle = (c: Capability, on: boolean) =>
    onConfig({
      ...config,
      capabilities: on ? [...config.capabilities, c] : config.capabilities.filter((x) => x !== c),
    });
  const line = provider
    ? l(
        `Provider: ${provider}. Choosing a provider turns nothing on.`,
        `المزوّد: ${provider}. اختيار المزوّد لا يفعّل شيئًا.`,
      )
    : l(
        'No AI provider chosen (Settings › AI). Imports work without AI.',
        'لم يُختر مزوّد (الإعدادات › الذكاء الاصطناعي). الاستيراد يعمل دون ذكاء اصطناعي.',
      );
  return (
    <PageSection
      title={l('AI help · optional, all off', 'مساعدة الذكاء الاصطناعي · اختيارية، كلها متوقفة')}
    >
      <Callout icon={Sparkles}>{line}</Callout>
      <div className="proto-form">
        <CapabilitySwitches
          available={provider !== null}
          isOn={(c) => config.capabilities.includes(c)}
          onToggle={toggle}
        />
      </div>
    </PageSection>
  );
}

function kindOptions(l: L) {
  return [
    { value: 'book' as const, label: l('Book', 'كتاب') },
    { value: 'notes' as const, label: l('Lecture notes', 'ملاحظات محاضرة') },
    { value: 'exam' as const, label: l('Exam paper', 'ورقة اختبار') },
  ];
}

function SourceFields({ config, onConfig }: Props) {
  const l = useL();
  const d = useDb();
  const banks = d.banks
    .filter((b) => !b.sharedBy && !b.archived)
    .map((b) => ({ value: b.id, label: b.name }));
  const kinds = kindOptions(l);
  const set = (patch: Partial<ImportConfig>) => onConfig({ ...config, ...patch });
  const rights = l(
    'I have the right to use this material for my own study.',
    'لدي حق استخدام هذه المادة لدراستي.',
  );
  const patient = l(
    'Required. Do not upload patient-identifiable information.',
    'مطلوب. لا ترفع معلومات تعرّف بالمرضى.',
  );
  return (
    <PageSection title={l('2 · Configure', '2 · الإعداد')}>
      <div className="proto-form">
        <SelectField
          label={l('Destination bank', 'البنك المستهدف')}
          value={config.bankId}
          options={banks}
          onChange={(bankId) => set({ bankId })}
        />
        <Segmented
          label={l('Source type', 'نوع المصدر')}
          value={config.kind}
          segments={kinds}
          onChange={(kind) => set({ kind })}
        />
        <TextField
          label={l('Pages', 'الصفحات')}
          value={config.pages}
          placeholder={l('All pages', 'كل الصفحات')}
          hint={l('For example 12–80. Leave empty for all.', 'مثال 12–80. اتركه فارغًا للكل.')}
          onChange={(pages) => set({ pages })}
        />
        <Checkbox
          label={rights}
          hint={patient}
          checked={config.rights}
          onChange={(next) => set({ rights: next })}
        />
      </div>
    </PageSection>
  );
}

/** Step 2: where the questions go and what the source is; rights confirmation required. */
export function ConfigureStep(props: Props) {
  const l = useL();
  return (
    <>
      <SourceFields {...props} />
      <AiPanel {...props} />
      <Callout icon={Clock}>
        {l(
          'The original file is deleted 7 days after the import ends. Questions stay.',
          'يُحذف الملف الأصلي بعد 7 أيام من انتهاء الاستيراد. تبقى الأسئلة.',
        )}
      </Callout>
      <Callout icon={ShieldCheck}>
        {l(
          'Simulation: no file leaves your device in this prototype.',
          'محاكاة: لا يغادر أي ملف جهازك في هذا النموذج.',
        )}
      </Callout>
    </>
  );
}
