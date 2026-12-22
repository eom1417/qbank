import { useState } from 'react';
import { Button } from '../core/Button.js';
import { ChevronRight, FileText } from '../core/icons.js';
import { useXrText } from '../i18n/text.js';
import { AnswerSet } from './AnswerSet.js';
import { Content, PlainText } from './Content.js';
import { AiExplanation, AiRequest, SourceExplanation, VerdictLine } from './Explanation.js';
import type { CaseView, QuestionView } from './model.js';
import type { StudySession } from './session.js';

interface FigureProps {
  lang: 'en' | 'ar';
  media: QuestionView['media'];
  figureLabel(mediaId: string): string;
  onOpenMedia(mediaId: string): void;
}

/** A case shared by linked questions; later questions start it collapsed to its opening. */
function SharedCase({ value, figures }: { value: CaseView; figures: FigureProps }) {
  const t = useXrText();
  const [open, setOpen] = useState(!value.continued);
  const label = t(open ? 'case.less' : 'case.more');
  return (
    <section className="x-case" data-open={open ? true : undefined}>
      <header className="x-case-head">
        <FileText className="x-icon" aria-hidden="true" />
        <span className="x-case-kind">{t('case.title')}</span>
        <span className="x-case-title">{value.title}</span>
      </header>
      <div className="x-case-body">
        <Content blocks={value.blocks} field="case" {...figures} />
      </div>
      {value.continued && (
        <Button
          size="compact"
          variant="quiet"
          trailingIcon={ChevronRight}
          onClick={() => setOpen(!open)}
        >
          {label}
        </Button>
      )}
    </section>
  );
}

function Revealed({ session, figures }: { session: StudySession; figures: FigureProps }) {
  const { reveal, state } = session;
  if (!reveal) return null;
  return (
    <div className="x-q-reveal">
      <VerdictLine chosen={state.chosen} correct={reveal.correct} />
      <SourceExplanation reveal={reveal} {...figures} />
      {reveal.ai && <AiExplanation reveal={reveal} lang={figures.lang} />}
      {!reveal.ai && session.assist && <AiRequest assist={session.assist} />}
    </div>
  );
}

/** The reading column: source line, shared case, stem, answers and, when allowed, the reveal. */
export function QuestionBody(props: { session: StudySession; onOpenMedia(mediaId: string): void }) {
  const t = useXrText();
  const { session } = props;
  const { question: q, state, rules } = session;
  const ids = Object.keys(q.media);
  const figures: FigureProps = {
    lang: q.lang,
    media: q.media,
    figureLabel: (id) => t('media.label', { n: ids.indexOf(id) + 1 }),
    onOpenMedia: props.onOpenMedia,
  };
  const locked = rules.review || state.locked || state.submitted;
  const eliminate = rules.limited ? undefined : session.eliminate;
  return (
    <PlainText.Provider value={q.plain ?? false}>
      <article className="x-q" lang={q.lang} dir={q.lang === 'ar' ? 'rtl' : 'ltr'}>
        <p className="x-q-meta">
          <span className="x-sr">{t('q.source')}: </span>
          <span className="x-q-source">{q.source}</span>
          {q.topics.map((topic) => (
            <span key={topic} className="x-q-topic">
              {topic}
            </span>
          ))}
        </p>
        {q.case && <SharedCase key={q.id} value={q.case} figures={figures} />}
        <div className="x-q-stem">
          <Content blocks={q.stem} field="stem" {...figures} />
        </div>
        <AnswerSet
          {...figures}
          options={q.options}
          choose={q.choose}
          chosen={state.chosen}
          eliminated={state.eliminated}
          locked={locked}
          correct={session.reveal?.correct ?? null}
          onChoose={session.choose}
          onEliminate={eliminate}
        />
        <Revealed session={session} figures={figures} />
      </article>
    </PlainText.Provider>
  );
}
