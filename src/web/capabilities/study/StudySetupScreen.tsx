import { type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import type { StudyKind } from '../../../contracts/study.js';
import {
  Alert,
  Button,
  buttonClass,
  Card,
  Checkbox,
  Heading,
  MutedText,
  NarrowColumn,
  Row,
  SelectField,
  TextField,
} from '../../design-system/index.js';
import { useAction } from '../../platform/forms/use-submit.js';
import { useI18n } from '../../platform/i18n/i18n.js';
import { startExam, startStudy } from './api.js';
import { ExamOptions, timingOf } from './ExamOptions.js';
import { LibraryBanks } from './LibraryBanks.js';
import { ScopeFields } from './ScopeFields.js';
import { SharesFields } from './SharesFields.js';
import { useStudySetup } from './use-study-setup.js';

const KINDS: StudyKind[] = ['smart_mix', 'random', 'new', 'weak', 'wrong', 'due', 'flagged'];

/** What is ready, and what to do when it is fewer than asked for (FR-12-001). */
function Availability({
  available,
  size,
  onUseAll,
}: {
  available: number | null;
  size: number;
  onUseAll(): void;
}) {
  const { t } = useI18n();
  if (available === null) return null;
  if (available === 0) return <Alert tone="info">{t('study.setup.none')}</Alert>;
  if (available >= size)
    return (
      <MutedText>
        {t('study.setup.available')} {available}
      </MutedText>
    );
  return (
    <Alert tone="info">
      {t('study.setup.notEnough')} {available}. {t('study.setup.widen')}{' '}
      <Button variant="secondary" onClick={onUseAll}>
        {t('study.setup.useAvailable')}
      </Button>
    </Alert>
  );
}

type Setup = ReturnType<typeof useStudySetup>;

/** The banks, kind, number and favourites of the session. */
function SetupFields({ setup }: { setup: Setup }) {
  const { t } = useI18n();
  return (
    <>
      <LibraryBanks
        bankIds={setup.bankIds}
        onToggle={setup.toggleBank}
        onLibrary={setup.clearBanks}
      />
      <SelectField
        label={t('study.setup.kind')}
        value={setup.kind}
        options={KINDS.map((k) => ({ value: k, label: t(`study.kind.${k}`) }))}
        onChange={(e) => setup.setKind(e.target.value as StudyKind)}
      />
      <TextField
        label={t('study.setup.size')}
        type="number"
        min={1}
        max={200}
        value={setup.size}
        onChange={(e) => setup.setSize(Number(e.target.value))}
      />
      <Checkbox
        label={t('study.setup.favorites')}
        checked={setup.favoritesOnly}
        onChange={(e) => setup.setFavoritesOnly(e.target.checked)}
      />
    </>
  );
}

/** Starts the chosen session and opens it: the Tutor screen, or the exam. */
function useStart(setup: Setup) {
  const navigate = useNavigate();
  return useAction(async () => {
    const scope = setup.scope;
    if (scope === null) return;
    if (setup.mode === 'exam') {
      const exam = await startExam(
        scope,
        setup.kind,
        setup.size,
        timingOf(setup.timing, setup.amount),
      );
      return void navigate(`/exam/sessions/${exam.id}`);
    }
    const session = await startStudy(scope, setup.kind, setup.size, setup.shares);
    void navigate(`/study/sessions/${session.id}`);
  });
}

/** Tutor (answers as you go) or exam (answers at the end). */
function ModeField({ setup }: { setup: Setup }) {
  const { t } = useI18n();
  const modes = [
    { value: 'tutor', label: t('exam.mode.tutor') },
    { value: 'exam', label: t('exam.mode.exam') },
  ];
  return (
    <SelectField
      label={t('exam.mode')}
      value={setup.mode}
      options={modes}
      onChange={(e) => setup.setMode(e.target.value as 'tutor' | 'exam')}
    />
  );
}

/** Studying with others: invitations (M43), weekly reviews and monthly assessments (M45–M46). */
function TogetherLinks() {
  const { t } = useI18n();
  return (
    <Row>
      <Link className={buttonClass('secondary')} to="/study/invites">
        {t('invites.link')}
      </Link>
      <Link className={buttonClass('secondary')} to="/study/rounds">
        {t('rounds.link')}
      </Link>
    </Row>
  );
}

/** Choosing banks, kind and number, then starting (UI-13, JY-07). */
export function StudySetupScreen() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const setup = useStudySetup(params.get('bank'));
  const start = useStart(setup);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void start.run();
  };
  const ready = setup.available !== null && setup.available >= setup.size && setup.size > 0;
  return (
    <NarrowColumn>
      <Heading>{t('study.setup.title')}</Heading>
      <TogetherLinks />
      <Card>
        <form className="qb-stack" onSubmit={submit} noValidate>
          <ModeField setup={setup} />
          <SetupFields setup={setup} />
          <ScopeFields choices={setup.choices} />
          {setup.kind === 'smart_mix' && (
            <SharesFields shares={setup.shares} groups={setup.groups} onChange={setup.setShares} />
          )}
          {setup.mode === 'exam' && (
            <ExamOptions
              timing={setup.timing}
              amount={setup.amount}
              onTiming={setup.setTiming}
              onAmount={setup.setAmount}
            />
          )}
          <Availability
            available={setup.available}
            size={setup.size}
            onUseAll={() => setup.setSize(setup.available ?? 1)}
          />
          {start.error && <Alert tone="error">{t(start.error)}</Alert>}
          <Button type="submit" busy={start.busy} disabled={!ready}>
            {t(setup.mode === 'exam' ? 'exam.start' : 'study.setup.start')}
          </Button>
        </form>
      </Card>
    </NarrowColumn>
  );
}
