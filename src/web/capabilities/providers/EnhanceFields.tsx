import type { Enhancements } from '../../../contracts/ai-capabilities.js';
import { Checkbox, MutedText, SelectField, Stack, Subtitle } from '../../design-system/index.js';
import { useI18n, type MessageKey } from '../../platform/i18n/i18n.js';

type Switch = Exclude<keyof Enhancements, 'completeOptions' | 'mapping'>;

/** Each AI feature the owner may switch on or off, in the order they run (A2). */
const SWITCHES: readonly Switch[] = [
  'improveCapture',
  'ocrCorrection',
  'readMarks',
  'recoverSource',
  'organize',
  'spelling',
  'polishText',
  'verifyAnswers',
  'findAnswer',
  'topicReview',
  'explainOptions',
  'updateNotes',
  'classify',
  'duplicates',
];
const COUNTS = [0, 3, 4, 5] as const;

interface Props {
  value: Enhancements;
  onChange(next: Enhancements): void;
}

/** The option count up to which new options are added (0: none). */
function CompleteOptions({ value, onChange }: Props) {
  const { t } = useI18n();
  return (
    <SelectField
      label={t('enhance.completeOptions')}
      options={COUNTS.map((count) => ({
        value: String(count),
        label:
          count === 0
            ? t('enhance.completeOptions.off')
            : `${t('enhance.completeOptions.to')} ${count}`,
      }))}
      value={String(value.completeOptions)}
      onChange={(event) =>
        onChange({
          ...value,
          completeOptions: Number(event.target.value) as Enhancements['completeOptions'],
        })
      }
    />
  );
}

const STRATEGIES = ['local', 'hybrid', 'ai'] as const;

/** How the document is mapped (B): locally, the AI where unsure, or the AI first. */
function Mapping({ value, onChange }: Props) {
  const { t } = useI18n();
  return (
    <div>
      <SelectField
        label={t('enhance.mapping')}
        options={STRATEGIES.map((strategy) => ({
          value: strategy,
          label: t(`enhance.mapping.${strategy}`),
        }))}
        value={value.mapping ?? 'local'}
        onChange={(event) =>
          onChange({ ...value, mapping: event.target.value as (typeof STRATEGIES)[number] })
        }
      />
      <MutedText>{t('enhance.mapping.hint')}</MutedText>
    </div>
  );
}

/**
 * "Improve questions with AI" (DEC-34, A2): each AI feature is the owner's choice on its own, and
 * one left unset is off; options are completed up to a chosen number.
 */
export function EnhanceFields({ value, onChange }: Props) {
  const { t } = useI18n();
  return (
    <Stack>
      <Subtitle>{t('enhance.title')}</Subtitle>
      <MutedText>{t('enhance.lead')}</MutedText>
      <Mapping value={value} onChange={onChange} />
      <CompleteOptions value={value} onChange={onChange} />
      {SWITCHES.map((key) => (
        <div key={key}>
          <Checkbox
            checked={value[key] === true}
            onChange={(event) => onChange({ ...value, [key]: event.target.checked })}
            label={t(`enhance.${key}` as MessageKey)}
          />
          <MutedText>{t(`enhance.${key}.hint` as MessageKey)}</MutedText>
        </div>
      ))}
    </Stack>
  );
}
