import { useNavigate } from 'react-router';
import type { RoundKind, RoundSummary } from '../../../contracts/study-rounds.js';
import {
  Alert,
  Button,
  Card,
  ConfirmButton,
  MutedText,
  Row,
  Stack,
  Subtitle,
} from '../../design-system/index.js';
import { useAction } from '../../platform/forms/use-submit.js';
import { fill } from '../../platform/i18n/fill.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { MonthlyResults, WeeklyResults } from './RoundResults.js';
import { archiveRound, startRound } from './rounds-api.js';

/** One round: this week's review and this month's assessment, and what came of them. */
export function RoundCard({ round, reload }: { round: RoundSummary; reload(): void }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const open = useAction(async (kind: RoundKind) => {
    const session = await startRound(round.id, kind);
    void navigate(`/${kind === 'weekly' ? 'study' : 'exam'}/sessions/${session.id}`);
  });
  const end = useAction(async () => {
    await archiveRound(round.id);
    reload();
  });
  const label = (kind: RoundKind, mine: RoundSummary['weekly']) =>
    t(`rounds.${kind}.${mine === null ? 'start' : mine.finished ? 'again' : 'resume'}`);
  return (
    <Card>
      <Stack>
        <Subtitle>
          <bdi>{round.name}</bdi>
        </Subtitle>
        <MutedText>
          {round.mine ? t('rounds.yours') : fill(t('rounds.of'), { name: round.ownerName })}
          {' · '}
          <bdi>{round.banks.map((b) => b.name).join('، ')}</bdi>
        </MutedText>
        <Row>
          <Button busy={open.busy} onClick={() => void open.run('weekly')}>
            {label('weekly', round.weekly)}
          </Button>
          <Button variant="secondary" busy={open.busy} onClick={() => void open.run('monthly')}>
            {label('monthly', round.monthly)}
          </Button>
        </Row>
        {open.error && <Alert tone="error">{t(open.error)}</Alert>}
        <Subtitle>{t('rounds.weekly.title')}</Subtitle>
        <WeeklyResults roundId={round.id} />
        <Subtitle>{fill(t('rounds.monthly.title'), { minutes: round.monthlyMinutes })}</Subtitle>
        <MonthlyResults roundId={round.id} />
        {round.mine && (
          <ConfirmButton
            label={t('rounds.end')}
            confirmLabel={t('rounds.end.confirm')}
            busy={end.busy}
            onConfirm={() => void end.run()}
          />
        )}
      </Stack>
    </Card>
  );
}
