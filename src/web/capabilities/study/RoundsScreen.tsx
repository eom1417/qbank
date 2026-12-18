import { useCallback, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import type { RoundKind, RoundSummary } from '../../../contracts/study-rounds.js';
import {
  Alert,
  Button,
  Card,
  ConfirmButton,
  Heading,
  MutedText,
  NarrowColumn,
  Row,
  Stack,
  Subtitle,
  TextField,
} from '../../design-system/index.js';
import { useQuery } from '../../platform/api/use-query.js';
import { useAction } from '../../platform/forms/use-submit.js';
import { fill } from '../../platform/i18n/fill.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { OwnBankChecks } from './BankChecks.js';
import { MonthlyResults, WeeklyResults } from './RoundResults.js';
import { archiveRound, createRound, fetchRounds, startRound } from './rounds-api.js';

const NUMBERS = { weeklySize: 20, monthlySize: 50, monthlyMinutes: 60 };

/** One round: this week's review and this month's assessment, and what came of them. */
function RoundCard({ round, reload }: { round: RoundSummary; reload(): void }) {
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

/** The owner sets up a round over some of their banks (M45–M46). */
function RoundForm({ onMade }: { onMade(): void }) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [bankIds, setBankIds] = useState<string[]>([]);
  const [numbers, setNumbers] = useState(NUMBERS);
  const make = useAction(async () => {
    await createRound({ name, bankIds, ...numbers });
    setName('');
    setBankIds([]);
    onMade();
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void make.run();
  };
  const number = (key: keyof typeof NUMBERS, max: number) => (
    <TextField
      label={t(`rounds.${key}`)}
      type="number"
      min={1}
      max={max}
      value={numbers[key]}
      onChange={(event) => setNumbers({ ...numbers, [key]: Number(event.target.value) })}
    />
  );
  return (
    <form className="qb-stack" onSubmit={submit} noValidate>
      <TextField label={t('rounds.name')} value={name} onChange={(e) => setName(e.target.value)} />
      <MutedText>{t('invites.banks')}</MutedText>
      <OwnBankChecks chosen={bankIds} onChange={setBankIds} />
      {number('weeklySize', 100)}
      {number('monthlySize', 200)}
      {number('monthlyMinutes', 360)}
      {make.error && <Alert tone="error">{t(make.error)}</Alert>}
      <Button type="submit" busy={make.busy} disabled={name.trim() === '' || bankIds.length === 0}>
        {t('rounds.create')}
      </Button>
    </form>
  );
}

/** Weekly shared reviews and monthly assessments with the people one studies with (M45–M46). */
export function RoundsScreen() {
  const { t } = useI18n();
  const { state, reload } = useQuery(useCallback(() => fetchRounds(), []));
  return (
    <NarrowColumn>
      <Heading>{t('rounds.title')}</Heading>
      <MutedText>{t('rounds.intro')}</MutedText>
      {state.status === 'ready' &&
        state.data.rounds.map((round) => (
          <RoundCard key={round.id} round={round} reload={reload} />
        ))}
      {state.status === 'ready' && state.data.rounds.length === 0 && (
        <MutedText>{t('invites.none')}</MutedText>
      )}
      <Card>
        <Subtitle>{t('rounds.new')}</Subtitle>
        <RoundForm onMade={reload} />
      </Card>
    </NarrowColumn>
  );
}
