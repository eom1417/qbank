import { Button } from '../core/Button.js';
import { Badge, InlineStatus, ProgressUnknown } from '../core/Feedback.js';
import { BookOpen, CircleCheck, CircleX, Info, RotateCcw, Sparkles } from '../core/icons.js';
import { useXrText } from '../i18n/text.js';
import { Content } from './Content.js';
import type { AssistRequest, Media, Reveal } from './model.js';
import './explanation.css';

/** One line after answering; the options carry the detailed marks (no duplicate banner). */
export function VerdictLine({
  chosen,
  correct,
}: {
  chosen: readonly string[];
  correct: readonly string[];
}) {
  const t = useXrText();
  const right =
    chosen.length > 0 &&
    chosen.length === correct.length &&
    chosen.every((l) => correct.includes(l));
  const key = correct.join(', ');
  if (chosen.length === 0)
    return (
      <p className="x-verdict" data-tone="none" role="status">
        <Info className="x-icon" aria-hidden="true" />
        <span>{t('verdict.unanswered', { key })}</span>
      </p>
    );
  const Glyph = right ? CircleCheck : CircleX;
  return (
    <p className="x-verdict" data-tone={right ? 'right' : 'wrong'} role="status">
      <Glyph className="x-icon" aria-hidden="true" />
      <strong>{t(right ? 'verdict.correct' : 'verdict.incorrect')}</strong>
      {!right && <span className="x-verdict-key">{t('verdict.key', { key })}</span>}
    </p>
  );
}

interface ExplanationProps {
  reveal: Reveal;
  lang: 'en' | 'ar';
  media: Record<string, Media>;
  figureLabel(mediaId: string): string;
  onOpenMedia(mediaId: string): void;
}

/** The book's own explanation: primary, complete, with its source and references. */
export function SourceExplanation({
  reveal,
  lang,
  media,
  figureLabel,
  onOpenMedia,
}: ExplanationProps) {
  const t = useXrText();
  return (
    <section className="x-expl" aria-labelledby="x-expl-title">
      <header className="x-expl-head">
        <h3 id="x-expl-title" className="x-expl-title">
          {t('expl.title')}
        </h3>
        <span className="x-expl-source">
          <BookOpen className="x-icon x-icon--s" aria-hidden="true" />
          {t('expl.from', { source: reveal.sourceName })}
        </span>
      </header>
      {reveal.explanation.length > 0 ? (
        <Content
          blocks={reveal.explanation}
          field="explanation"
          lang={lang}
          media={media}
          figureLabel={figureLabel}
          onOpenMedia={onOpenMedia}
        />
      ) : (
        <p className="x-expl-none">{t('expl.none')}</p>
      )}
      {reveal.references.length > 0 && (
        <div className="x-expl-refs">
          <h4>{t('expl.references')}</h4>
          <ol>
            {reveal.references.map((ref) => (
              <li key={ref}>{ref}</li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}

/** Generated text, collapsed and visibly different from the source (DEC-47). */
export function AiExplanation({ reveal, lang }: { reveal: Reveal; lang: 'en' | 'ar' }) {
  const t = useXrText();
  if (!reveal.ai) return null;
  return (
    <details className="x-ai">
      <summary className="x-ai-summary">
        <Sparkles className="x-icon x-icon--s" aria-hidden="true" />
        <span className="x-ai-title">{t('ai.title')}</span>
        <Badge>{t('ai.generated')}</Badge>
        <span className="x-ai-provider">{reveal.ai.provider}</span>
      </summary>
      <div className="x-ai-body">
        <p className="x-ai-note">{t('ai.note')}</p>
        <Content blocks={reveal.ai.blocks} field="ai" lang={lang} />
      </div>
    </details>
  );
}

/** Asks the learner's provider for an explanation; the button names where content goes. */
export function AiRequest({ assist }: { assist: AssistRequest }) {
  const t = useXrText();
  const provider = assist.provider;
  if (assist.state === 'working')
    return (
      <div className="x-ai-request">
        <ProgressUnknown label={t('ai.working', { provider })} />
        <span className="x-ai-note">{t('ai.working', { provider })}</span>
      </div>
    );
  return (
    <div className="x-ai-request">
      {assist.state === 'failed' && (
        <InlineStatus tone="danger" icon={CircleX}>
          {t('ai.failed')}
        </InlineStatus>
      )}
      <Button
        icon={assist.state === 'failed' ? RotateCcw : Sparkles}
        size="compact"
        onClick={assist.request}
      >
        {t(assist.state === 'failed' ? 'ai.retry' : 'ai.request', { provider })}
      </Button>
      <span className="x-ai-note">{t('ai.sends', { provider })}</span>
    </div>
  );
}
