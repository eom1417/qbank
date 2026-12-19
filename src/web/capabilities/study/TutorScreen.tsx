import { useParams } from 'react-router';
import type { ItemResponse } from '../../../contracts/study.js';
import { Alert, Button, MutedText, Row, Stack } from '../../design-system/index.js';
import { useAction } from '../../platform/forms/use-submit.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { markedChoices } from '../exam-ui/choices.js';
import { HighlightBar } from '../exam-ui/HighlightBar.js';
import { HighlightContext } from '../exam-ui/highlight-context.js';
import { QuestionCard } from '../exam-ui/QuestionCard.js';
import { AiExplainCard } from './AiExplainCard.js';
import { pictureUrlOf } from './api.js';
import { MarksBar } from './MarksBar.js';
import { TutorFinish } from './TutorFinish.js';
import { ProvenanceLine } from './ProvenanceLine.js';
import { SolutionView } from './SolutionView.js';
import { useItemHighlights } from './use-item-highlights.js';
import { useTutor } from './use-tutor.js';

/** The question as asked, its options marked only once answered. */
function QuestionView({
  tutor,
  sessionId,
}: {
  tutor: ReturnType<typeof useTutor>;
  sessionId: string;
}) {
  const { t } = useI18n();
  const item = tutor.item as ItemResponse;
  const eliminate = useAction(tutor.eliminate);
  return (
    <QuestionCard
      question={item}
      pictureUrl={pictureUrlOf(sessionId)}
      choices={markedChoices(item.options, item.solution, t)}
      selected={tutor.selected}
      disabled={item.solution !== null}
      onChoose={tutor.setSelected}
      eliminated={item.eliminated}
      onEliminate={(letters) => void eliminate.run(letters)}
    >
      {eliminate.error && <Alert tone="error">{t(eliminate.error)}</Alert>}
    </QuestionCard>
  );
}

/** Previous and next; moving saves the place on the server. */
function Navigation({ tutor }: { tutor: ReturnType<typeof useTutor> }) {
  const { t } = useI18n();
  const item = tutor.item as ItemResponse;
  const move = useAction(async (position: number) => tutor.go(position));
  return (
    <Row>
      <Button
        variant="secondary"
        disabled={item.position === 0}
        busy={move.busy}
        onClick={() => void move.run(item.position - 1)}
      >
        {t('study.previous')}
      </Button>
      <Button
        variant="secondary"
        disabled={item.position >= item.total - 1}
        busy={move.busy}
        onClick={() => void move.run(item.position + 1)}
      >
        {t('study.next')}
      </Button>
    </Row>
  );
}

/** One question at a time: choose, send, then see the solution (UI-14, JY-07). */
export function TutorScreen() {
  const { t } = useI18n();
  const sessionId = useParams()['id'] ?? '';
  const tutor = useTutor(sessionId);
  const submit = useAction(tutor.submit);
  const item = tutor.item;
  const highlights = useItemHighlights(sessionId, item);
  if (tutor.error) return <Alert tone="error">{t(tutor.error as 'error.internal')}</Alert>;
  if (!item || !tutor.session) return <MutedText>{t('common.loading')}</MutedText>;
  return (
    <Stack>
      <MutedText>
        {t('study.progress')} {item.position + 1} {t('study.of')} {item.total}
      </MutedText>
      {!item.questionId && <Alert tone="info">{t('study.deleted')}</Alert>}
      <ProvenanceLine provenance={item.provenance} />
      {item.reason && (
        <MutedText>
          {t('plan.reason')} {t(`plan.reason.${item.reason}`)}
        </MutedText>
      )}
      <MarksBar sessionId={sessionId} item={item} onChange={tutor.setItem} />
      <HighlightBar tools={highlights} />
      <HighlightContext.Provider value={highlights.view}>
        <QuestionView tutor={tutor} sessionId={sessionId} />
        {item.solution && (
          <SolutionView solution={item.solution} pictureUrl={pictureUrlOf(sessionId)} />
        )}
      </HighlightContext.Provider>
      {item.solution === null ? (
        <Button
          busy={submit.busy}
          disabled={tutor.selected.length === 0}
          onClick={() => void submit.run()}
        >
          {t('study.submit')}
        </Button>
      ) : (
        <AiExplainCard sessionId={sessionId} position={item.position} />
      )}
      {submit.error && <Alert tone="error">{t(submit.error)}</Alert>}
      <Navigation tutor={tutor} />
      <TutorFinish sessionId={sessionId} item={item} onGo={(p) => void tutor.go(p)} />
    </Stack>
  );
}
