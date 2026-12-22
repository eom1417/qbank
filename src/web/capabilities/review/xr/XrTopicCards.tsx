import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import type { TopicCardsResponse } from '../../../../contracts/questions.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { EmptyState } from '../../../design-system/components/xr/core/Data.js';
import { ArrowLeft, BookOpen } from '../../../design-system/components/xr/core/icons.js';
import { PageHeader, PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { Problem } from '../../library/xr/Problem.js';
import { useTopicCards } from '../use-topic-cards.js';
import { TopicNote } from './TopicNote.js';

type TopicCard = TopicCardsResponse['cards'][number];

/** One card: the question as printed first, then its topic review when the owner asks. */
function Card({ card, n }: { card: TopicCard; n: number }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const toggle = (
    <Button size="compact" variant={open ? 'quiet' : 'primary'} onClick={() => setOpen(!open)}>
      {t(open ? 'topics.hide' : 'topics.show')}
    </Button>
  );
  return (
    <PageSection title={fill(t('xr.topics.card'), { n })} actions={toggle}>
      <p dir="auto">{card.stem}</p>
      <ul className="x-policy" aria-label={t('note.options')}>
        {card.options.map((option) => (
          <li key={option.letter} dir="auto">
            {option.label} {option.text}
          </li>
        ))}
      </ul>
      {open && <TopicNote note={card.note} />}
    </PageSection>
  );
}

function Cards({ cards }: { cards: readonly TopicCard[] }) {
  const { t } = useI18n();
  if (cards.length === 0)
    return <EmptyState icon={BookOpen} title={t('topics.title')} body={t('topics.empty')} />;
  return cards.map((card, index) => <Card key={card.id} card={card} n={index + 1} />);
}

/**
 * Topic cards (DEC-34): the questions that cannot be answered as printed (notes only, missing
 * data, unclear), studied as a question first, then its topic review.
 */
export function XrTopicCards() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const bankId = useParams()['bankId'] ?? '';
  const state = useTopicCards(bankId);
  const back = (
    <Button icon={ArrowLeft} onClick={() => void navigate(`/banks/${bankId}`)}>
      {t('xr.topics.back')}
    </Button>
  );
  return (
    <>
      <PageHeader title={t('topics.title')} description={t('topics.lead')} actions={back} />
      {state.status === 'loading' && <div aria-busy="true" />}
      {state.status === 'error' && <Problem error={state.error} />}
      {state.status === 'ready' && <Cards cards={state.data.cards} />}
    </>
  );
}
