import type {
  DueForecastResponse,
  InsightsQuery,
  InsightsResponse,
} from '../../../../contracts/analytics.js';
import { localDateIn, plusDays } from '../../../../contracts/local-day.js';
import type { Actor } from '../../identity/index.js';
import { accuracyByClass, GROUP_MINIMUM } from '../domain/class-accuracy.js';
import { nextDue } from '../domain/mastery.js';
import { accuracy } from '../domain/metrics.js';
import { banksOf, weekRows } from './analytics.js';
import type { StudyDeps } from './deps.js';
import { invitedScopes } from './library-scope.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const FORECAST_DAYS = 7;

/** The questions the learner may study, their graded answers and their classifications. */
async function recordOf(deps: StudyDeps, actor: Actor, bankId: string | undefined) {
  const own = { library: actor.accountId, scope: { bankIds: await banksOf(deps, actor, bankId) } };
  const libraries = bankId ? [own] : [own, ...(await invitedScopes(deps, actor))];
  const pools = await Promise.all(
    libraries.map(({ library, scope }) => deps.questions.studyPool(library, scope)),
  );
  const classes = await Promise.all(
    libraries.map(({ library, scope }) =>
      deps.questions.classesOf(library, { bankIds: scope.bankIds }),
    ),
  );
  const history = await deps.sessions.attemptHistory(actor.accountId);
  return { pool: pools.flat(), classes: classes.flat(), history };
}

/**
 * The learner's own results in a period (S-19): every graded answer since the period began,
 * the different questions answered, accuracy, weeks, and systems and categories weakest first.
 */
export async function learnerInsights(
  deps: StudyDeps,
  actor: Actor,
  query: InsightsQuery,
): Promise<InsightsResponse> {
  const { pool, classes, history } = await recordOf(deps, actor, query.bankId);
  const since = query.days ? deps.clock.now().getTime() - Number(query.days) * DAY_MS : 0;
  const answers = pool.flatMap((q) =>
    (history.get(q.id) ?? [])
      .filter((a) => a.at.getTime() >= since)
      .map((a) => ({ ...a, questionId: q.id })),
  );
  const asked = new Set(pool.map((q) => q.id));
  const left = (await deps.sessions.leftUnanswered(actor.accountId)).filter(
    (l) => asked.has(l.questionId) && l.at.getTime() >= since,
  );
  const ofKind = (kind: 'system' | 'category') => classes.filter((c) => c.kind === kind);
  return {
    answered: answers.length,
    shown: answers.length + left.length,
    unique: new Set(answers.map((a) => a.questionId)).size,
    accuracy: accuracy(answers.filter((a) => a.correct).length, answers.length),
    weeks: weekRows(answers),
    systems: accuracyByClass(answers, ofKind('system')),
    categories: accuracyByClass(answers, ofKind('category')),
    groupMinimum: GROUP_MINIMUM,
  };
}

/**
 * How many questions the spaced-repetition schedule brings back on each of the learner's next
 * 7 days (DEC-12, BE-26); what is overdue counts today. Never-answered questions are not due.
 */
export async function dueForecast(
  deps: StudyDeps,
  actor: Actor,
  query: { bankId?: string | undefined; timeZone: string },
): Promise<DueForecastResponse> {
  const { pool, history } = await recordOf(deps, actor, query.bankId);
  const now = deps.clock.now();
  const dayOf = localDateIn(query.timeZone);
  const today = dayOf(now);
  const counts = new Map(
    Array.from({ length: FORECAST_DAYS }, (_, i) => [plusDays(today, i), 0] as [string, number]),
  );
  for (const question of pool) {
    const due = nextDue(history.get(question.id) ?? []);
    if (due === null) continue;
    const day = due.getTime() <= now.getTime() ? today : dayOf(due);
    const count = counts.get(day);
    if (count !== undefined) counts.set(day, count + 1);
  }
  return { days: [...counts].map(([date, due]) => ({ date, due })) };
}
