import {
  Button,
  Card,
  CodeText,
  Heading,
  MutedText,
  Stack,
  Subtitle,
} from '../../design-system/index.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { useModeCopy } from '../identity/mode-copy.js';
import { FeedbackCard } from './FeedbackCard.js';
import { useSupportReport } from './use-support-report.js';

const TOPICS = ['pending', 'due', 'ai', 'import', 'rights', 'privacy'] as const;

/** A support report the owner reads, then copies themselves (FR-22-007): no content in it. */
function SupportCard() {
  const { t } = useI18n();
  const copy = useModeCopy();
  const { text, copied, build, copy: copyReport } = useSupportReport();
  return (
    <Card>
      <Stack>
        <Subtitle>{t('support.title')}</Subtitle>
        <MutedText>{copy('support.lead')}</MutedText>
        <Button variant="secondary" busy={build.busy} onClick={() => void build.run()}>
          {t('support.build')}
        </Button>
        {text && (
          <>
            <CodeText>{text}</CodeText>
            <Button variant="ghost" onClick={copyReport}>
              {t(copied ? 'support.copied' : 'support.copy')}
            </Button>
          </>
        )}
      </Stack>
    </Card>
  );
}

/**
 * Short answers to the common questions, each reachable by its anchor (UI-28, FR-22-006); on a
 * server each answer that differs is read from its server variant (M31, B3).
 */
export function HelpScreen() {
  const { t } = useI18n();
  const copy = useModeCopy();
  return (
    <Stack>
      <Heading>{t('help.title')}</Heading>
      <MutedText>{t('help.lead')}</MutedText>
      <FeedbackCard />
      {TOPICS.map((topic) => (
        <section key={topic} id={topic}>
          <Card>
            <Stack>
              <Subtitle>{t(`help.${topic}.title`)}</Subtitle>
              <p>{copy(`help.${topic}.body`)}</p>
            </Stack>
          </Card>
        </section>
      ))}
      <SupportCard />
    </Stack>
  );
}
