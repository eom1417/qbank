import { Alert, Button, MutedText, Row } from '../../design-system/index.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import type { useHighlights } from './use-highlights.js';

/** The highlight tool above a question (STU-04): select words, then press it. */
export function HighlightBar({ tools }: { tools: ReturnType<typeof useHighlights> }) {
  const { t } = useI18n();
  return (
    <>
      <Row>
        <Button
          variant="secondary"
          disabled={!tools.canAdd}
          // Keeps the selection: pressing the tool must not clear what it acts on.
          onMouseDown={(event) => event.preventDefault()}
          onClick={tools.add}
        >
          {t('study.highlight')}
        </Button>
        <MutedText>{t('study.highlight.hint')}</MutedText>
      </Row>
      {tools.failed && <Alert tone="error">{t('study.tools.failed')}</Alert>}
    </>
  );
}
