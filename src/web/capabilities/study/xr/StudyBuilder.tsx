import { useNavigate, useSearchParams } from 'react-router';
import { Button } from '../../../design-system/components/xr/core/Button.js';
import { Callout } from '../../../design-system/components/xr/core/Feedback.js';
import { Play, TriangleExclamationPoint } from '../../../design-system/components/xr/core/icons.js';
import { PageHeader } from '../../../design-system/components/xr/shell/AppShell.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { useStartSession } from '../use-start-session.js';
import { useStudySetup } from '../use-study-setup.js';
import { KindSection, MixSection, ShapeSection } from './BuilderShape.js';
import { FocusSection } from './BuilderFocus.js';
import { SourceSection } from './BuilderSource.js';
import { mixTotal, rulesKey, type Setup } from './builder-model.js';

/** What the live count says: counting, how many, fewer than asked, or none. */
function CountLines({ available, size }: { available: number | null; size: number }) {
  const { t } = useI18n();
  if (available === null)
    return (
      <p className="x-rail-count x-tnum" role="status">
        {t('xr.build.counting')}
      </p>
    );
  const fewer = available > 0 && available < size;
  const none = available === 0;
  return (
    <>
      <p className="x-rail-count x-tnum" role="status">
        {fill(t('xr.build.available'), { n: available })}
      </p>
      {fewer && <p className="x-hint">{fill(t('xr.build.fewer'), { n: available })}</p>}
      {none && <p className="x-hint">{t('xr.build.none')}</p>}
    </>
  );
}

/** The sticky rail (a bottom bar on phones): live server count, rules and Start. */
function SummaryRail({ setup }: { setup: Setup }) {
  const { t } = useI18n();
  const n = Math.min(setup.size, setup.available ?? 0);
  const start = useStartSession(setup, n);
  const blocked = setup.kind === 'smart_mix' && mixTotal(setup.shares) !== 100;
  const cannotStart = n === 0 || blocked || start.busy;
  const startKey = setup.mode === 'tutor' ? 'xr.build.start.tutor' : 'xr.build.start.exam';
  return (
    <aside className="x-rail" aria-label={t('xr.build.summary')}>
      <CountLines available={setup.available} size={setup.size} />
      <p className="x-hint">{fill(t(rulesKey(setup.mode, setup.timing)), { n: setup.amount })}</p>
      {start.error && (
        <Callout icon={TriangleExclamationPoint} tone="warning">
          {t(start.error)}
        </Callout>
      )}
      <Button variant="primary" icon={Play} disabled={cannotStart} onClick={() => void start.run()}>
        {fill(t(startKey), { n })}
      </Button>
    </aside>
  );
}

/** Studying with others: invitations (M43), weekly reviews and monthly assessments (M45–M46). */
function TogetherLinks() {
  const { t } = useI18n();
  const navigate = useNavigate();
  return (
    <>
      <Button onClick={() => void navigate('/study/invites')}>{t('xr.build.together')}</Button>
      <Button onClick={() => void navigate('/study/rounds')}>{t('xr.build.rounds')}</Button>
    </>
  );
}

/** Study setup (S-10) on the real scope rules: the count is the server's, nothing widens. */
export function StudyBuilder() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const setup = useStudySetup(params.get('bank'));
  return (
    <>
      <PageHeader
        title={t('xr.build.title')}
        description={t('xr.build.about')}
        actions={<TogetherLinks />}
      />
      <div className="x-split">
        <div>
          <ShapeSection setup={setup} />
          <SourceSection setup={setup} />
          <FocusSection choices={setup.choices} />
          <KindSection setup={setup} />
          {setup.kind === 'smart_mix' && <MixSection setup={setup} />}
        </div>
        <SummaryRail setup={setup} />
      </div>
    </>
  );
}
