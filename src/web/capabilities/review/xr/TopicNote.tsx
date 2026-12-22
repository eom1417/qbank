import type { SavedStudyNote } from '../../../../contracts/questions.js';
import { Badge, Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { Sparkles } from '../../../design-system/components/xr/core/icons.js';
import { useI18n, type MessageKey } from '../../../platform/i18n/i18n.js';
import { noteOptionLines } from '../use-topic-cards.js';

/** A titled part of the note; left out when it has nothing to say. */
function Part({ title, lines }: { title: MessageKey; lines: readonly string[] }) {
  const { t } = useI18n();
  if (lines.length === 0) return null;
  return (
    <>
      <h3 className="x-section-title">{t(title)}</h3>
      <ul className="x-policy">
        {lines.map((line, index) => (
          <li key={index} dir="auto">
            {line}
          </li>
        ))}
      </ul>
    </>
  );
}

type Source = SavedStudyNote['sources'][number];

/** One source: a link only where the page was opened and read (DEC-34). */
function SourceItem({ source }: { source: Source }) {
  const { t } = useI18n();
  const title = <bdi>{source.title}</bdi>;
  if (!source.url)
    return (
      <span className="x-hint">
        {title} {t('note.unverifiedSource')}
      </span>
    );
  return (
    <a href={source.url} target="_blank" rel="noreferrer noopener">
      {title}
    </a>
  );
}

function NoteSources({ sources }: { sources: readonly Source[] }) {
  const { t } = useI18n();
  if (sources.length === 0) return null;
  return (
    <>
      <h3 className="x-section-title">{t('note.sources')}</h3>
      <ul className="x-policy">
        {sources.map((source, index) => (
          <li key={index}>
            <SourceItem source={source} />
          </li>
        ))}
      </ul>
    </>
  );
}

/** The AI's topic review of one card (DEC-34), kept apart from the book and marked as AI. */
export function TopicNote({ note }: { note: SavedStudyNote }) {
  const { t } = useI18n();
  return (
    <Callout icon={Sparkles}>
      <p className="x-actions">
        <Badge tone="accent">
          <bdi>{note.topic}</bdi>
        </Badge>
        {note.domain && <span className="x-hint">{note.domain}</span>}
        <span className="x-hint">{t('note.topicReview')}</span>
      </p>
      {note.questionIssue && (
        <p className="x-hint">{`${t('note.issue')}: ${note.questionIssue}`}</p>
      )}
      <Part title="note.keyIdea" lines={[note.keyIdea]} />
      <Part title="note.whyAnswer" lines={[note.whyAnswer]} />
      <Part title="note.options" lines={noteOptionLines(note)} />
      <Part title="note.ifThen" lines={note.ifThen} />
      <Part title="note.pearls" lines={note.pearls} />
      <NoteSources sources={note.sources} />
    </Callout>
  );
}
