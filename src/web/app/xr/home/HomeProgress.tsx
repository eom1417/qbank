import { ProgressBar } from '../../../design-system/components/xr/core/Feedback.js';
import { BookOpen } from '../../../design-system/components/xr/core/icons.js';
import { PageSection, Row, Rows } from '../../../design-system/components/xr/shell/AppShell.js';
import { fill } from '../../../platform/i18n/fill.js';
import { useI18n } from '../../../platform/i18n/i18n.js';
import { useXrFormat } from '../../../capabilities/study/xr/format.js';
import { sessionPath, sessionTitle } from '../../../capabilities/study/xr/session-title.js';
import type { HomeData } from './home-data.js';

/** Sessions left unfinished, each opening at the question the learner left. */
export function ContinueSection({ active }: { active: HomeData['active'] }) {
  const { t } = useI18n();
  const open = (active?.sessions ?? []).filter((s) => s.status === 'active').slice(0, 3);
  if (open.length === 0) return null;
  return (
    <PageSection title={t('xr.home.continue')}>
      <Rows label={t('xr.home.inProgress')}>
        {open.map((s) => (
          <Row
            key={s.id}
            icon={BookOpen}
            title={<bdi>{sessionTitle(t, s)}</bdi>}
            meta={fill(t('xr.home.question'), { n: s.position + 1, total: s.total })}
            href={sessionPath(s.mode, s.id)}
            aside={
              <ProgressBar
                value={s.answered}
                max={s.total}
                label={fill(t('xr.home.answered'), { n: s.answered })}
                size="thin"
              />
            }
          />
        ))}
      </Rows>
    </PageSection>
  );
}

/** This week against the learner's own target: unique questions answered (M44). */
export function GoalSection({ goal }: { goal: HomeData['goal'] }) {
  const { t } = useI18n();
  const { questions } = useXrFormat();
  if (!goal) return null;
  const target = goal.questions;
  const edit = (
    <a href="/settings?section=goals">{t(target ? 'xr.home.goal.change' : 'xr.home.goal.set')}</a>
  );
  return (
    <PageSection title={t('xr.home.week')} actions={edit}>
      {target ? (
        <div className="x-form">
          <p className="x-rail-count x-tnum">
            {fill(t('xr.home.goal.of'), { done: goal.done, target: questions(target) })}
          </p>
          <ProgressBar
            value={Math.min(goal.done, target)}
            max={target}
            label={t('xr.home.goal.label')}
          />
        </div>
      ) : (
        <p className="x-hint">{fill(t('xr.home.goal.none'), { n: questions(goal.done) })}</p>
      )}
    </PageSection>
  );
}
