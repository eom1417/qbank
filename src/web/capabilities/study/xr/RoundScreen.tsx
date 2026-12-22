import { useCallback, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import type { RoundKind, RoundSummary } from '../../../../contracts/study-rounds.js';
import { useQuery } from '../../../platform/api/use-query.js';
import { useAction } from '../../../platform/forms/use-submit.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Switch } from '../../../design-system/components/xr/core/Choice.js';
import { Stat, Stats } from '../../../design-system/components/xr/core/Data.js';
import { Play } from '../../../design-system/components/xr/core/icons.js';
import { PageHeader, PageSection } from '../../../design-system/components/xr/shell/AppShell.js';
import { fetchSummary } from '../api.js';
import { fetchRoundChoices, fetchRounds, startRound, updateRoundChoices } from '../rounds-api.js';
import { useXrFormat } from './format.js';
import { RoundOutcomes } from './RoundOutcomes.js';
import { EndRound } from './EndRound.js';
import {
  mySessionOf,
  ROUND_KINDS,
  roundKindName,
  roundWindow,
  useRoundLength,
} from './RoundsList.js';
import { Problem } from '../../library/xr/Problem.js';
import { Missing, Waiting } from './ScreenState.js';

const pathOf = (kind: RoundKind, sessionId: string) =>
  `/${kind === 'weekly' ? 'study' : 'exam'}/sessions/${sessionId}`;

type Choices = { shareFlags: boolean; compare: boolean };

/** The member's own choices (M51): both off until they choose; each saved at once. */
function useChoices(roundId: string) {
  const { state, reload } = useQuery(useCallback(() => fetchRoundChoices(roundId), [roundId]));
  const [version, setVersion] = useState(0);
  const save = useAction(async (choice: Partial<Choices>) => {
    await updateRoundChoices(roundId, choice);
    reload();
    setVersion((v) => v + 1);
  });
  return { choices: state.status === 'ready' ? state.data : null, save, version };
}

function Consent({ consent }: { consent: ReturnType<typeof useChoices> }) {
  const { t } = useI18n();
  const { choices, save } = consent;
  if (!choices) return null;
  return (
    <PageSection title={t('xr.rounds.share')}>
      <div className="x-form">
        <Switch
          label={t('xr.rounds.shareFlags')}
          hint={t('xrg1.rounds.shareFlags.hint')}
          checked={choices.shareFlags}
          disabled={save.busy}
          onChange={(shareFlags) => void save.run({ shareFlags })}
        />
        <Switch
          label={t('xr.rounds.compare')}
          hint={t('xr.rounds.compare.hint')}
          checked={choices.compare}
          disabled={save.busy}
          onChange={(compare) => void save.run({ compare })}
        />
      </div>
      <Problem error={save.error} />
    </PageSection>
  );
}

/** The member's own finished result: private, with the way to every question. */
function Finished({ sessionId }: { sessionId: string }) {
  const { t } = useI18n();
  const { percent } = useXrFormat();
  const navigate = useNavigate();
  const { state } = useQuery(useCallback(() => fetchSummary(sessionId), [sessionId]));
  if (state.status !== 'ready') return null;
  const s = state.data;
  return (
    <PageSection title={t('xr.rounds.mine')}>
      <Stats label={t('xr.rounds.mine.label')}>
        <Stat
          label={t('xr.results.score')}
          value={percent(s.correct, s.total)}
          detail={fill(t('xr.rounds.ofTotal'), { correct: s.correct, total: s.total })}
        />
      </Stats>
      <Button onClick={() => void navigate(`/study/sessions/${sessionId}/summary`)}>
        {t('xr.rounds.openResults')}
      </Button>
    </PageSection>
  );
}

/** Start this period's set (drawn once by the server for everyone), resume it, or its result. */
function MyResult({ round, kind }: { round: RoundSummary; kind: RoundKind }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const mine = mySessionOf(round, kind);
  const open = useAction(async () => {
    const session = mine ? { id: mine.sessionId } : await startRound(round.id, kind);
    void navigate(pathOf(kind, session.id));
  });
  if (mine?.finished) return <Finished sessionId={mine.sessionId} />;
  /** A weekly set is what members share (DEC-67): none yet is a state, not a failure. */
  const nothingShared = open.error === 'error.not_enough_questions' && kind !== 'monthly';
  return (
    <div className="x-actions">
      <Button variant="primary" icon={Play} disabled={open.busy} onClick={() => void open.run()}>
        {t(mine ? 'xr.rounds.resume' : 'xr.rounds.start')}
      </Button>
      {nothingShared ? (
        <p className="x-hint">{t('xrg1.rounds.empty')}</p>
      ) : (
        <Problem error={open.error} />
      )}
    </div>
  );
}

function Round({ round, kind }: { round: RoundSummary; kind: RoundKind }) {
  const { t } = useI18n();
  const length = useRoundLength();
  const consent = useChoices(round.id);
  const rules = t(kind === 'weekly' ? 'xr.rounds.rules.tutor' : 'xr.rounds.rules.exam');
  const description = `${round.name} · ${roundWindow(round, kind, t)} · ${length(round, kind)} · ${rules}`;
  return (
    <>
      <PageHeader
        title={roundKindName(kind, t)}
        description={description}
        actions={round.mine && <EndRound roundId={round.id} />}
      />
      <MyResult round={round} kind={kind} />
      <Consent consent={consent} />
      <RoundOutcomes
        key={consent.version}
        round={round}
        kind={kind}
        compare={consent.choices?.compare ?? false}
      />
    </>
  );
}

const KINDS: readonly string[] = ROUND_KINDS;

/**
 * A weekly review, weekly exam or monthly assessment (DEC-53, DEC-67): consent first, results
 * private.
 */
export function RoundScreen() {
  const { id = '', kind = '' } = useParams();
  const { state } = useQuery(fetchRounds);
  if (state.status === 'loading') return <Waiting />;
  if (state.status === 'error') return <Missing error={state.error} />;
  const round = state.data.rounds.find((r) => r.id === id);
  if (!round || !KINDS.includes(kind)) return <Missing />;
  return <Round round={round} kind={kind as RoundKind} />;
}
