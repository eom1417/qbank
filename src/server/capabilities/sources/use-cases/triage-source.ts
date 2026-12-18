import type { Enhancements } from '../../../../contracts/ai-capabilities.js';
import type { AiFailure, AiProvider } from '../../providers/index.js';
import type { QuestionRow, ReviewReason } from '../../questions/index.js';
import type { OnStep } from '../detection/contract.js';
import { DEFECT_REASONS } from '../domain/defects.js';
import type { SourcesDeps } from './deps.js';
import { checkNewOptions, guardMeaning } from './check-improvements.js';
import { reportStep } from './enhance-steps.js';
import { improveQuestions, improverCapabilities } from './improve-questions.js';
import type { ImproveRules } from '../domain/triage/improve.js';
import {
  triageAnswers,
  type Triaged,
  type TriageResult,
  type TriageRoles,
} from './triage-answers.js';
import { changeOf, defectsNow } from './triage-change.js';
import { contextsOf } from './question-context.js';
import {
  asTriage,
  fileAnswerOf,
  isOpen,
  needsImproving,
  seesAll,
  shown,
  triageable,
  worksOf,
  type Work,
} from './triage-work.js';

/** The models of one run and what the owner chose to improve (DEC-33, DEC-34). */
export interface TriageSettings {
  team: TriageRoles & { improver: AiProvider };
  enhance: Enhancements;
  /** Each improvement's result, for the import card (M41). */
  onStep?: OnStep;
}

/** Defects whose lost words the book's explanation may hold (M41: options read into it). */
const LOST_OPTIONS = new Set(['too_few_options', 'malformed_options']);

/** The explanation as evidence, only for a question that lost options or holds other text. */
function evidenceOf(work: Work): { explanation?: string } {
  const explanation = work.row.explanation;
  const lost = defectsNow(work, shown(work)).some((reason) => LOST_OPTIONS.has(reason));
  return lost && explanation ? { explanation } : {};
}

/** The improver's rules from the job's own choices (A2). */
const improveRulesOf = (enhance: Enhancements): ImproveRules => ({
  organize: enhance.organize === true,
  polish: enhance.polishText ? 'full' : enhance.spelling ? 'spelling' : 'off',
  most: enhance.completeOptions,
});

/**
 * Organizing where a question needs it, and the chosen text improvements (M41: the same rule for
 * every import and re-check). New options only where the answer is known or will be verified,
 * so a new option is never left unchecked.
 */
async function improveAll(works: Work[], settings: TriageSettings) {
  const { enhance } = settings;
  const rules = improveRulesOf(enhance);
  if (improverCapabilities(rules).length === 0) {
    await reportStep(settings.onStep, 'improve', 'off');
    return null;
  }
  const chosen = works.filter((work) => needsImproving(work, rules, defectsNow(work, shown(work))));
  const items = chosen.map((work) => {
    const right = fileAnswerOf(work.row);
    // A new option only where the answer is printed or will be found (DEC-54 §9).
    const checkable = seesAll(work) && (right !== null || enhance.findAnswer === true);
    const mayAdd = enhance.completeOptions > 0 && checkable;
    return { question: work.question, right, mayAdd, ...evidenceOf(work) };
  });
  const result = await improveQuestions(settings.team.improver, items, rules);
  for (const work of chosen) work.improved = result.byId.get(work.question.id) ?? null;
  const answered = result.byId.size;
  const left = result.failure ? 0 : items.length - answered;
  await reportStep(settings.onStep, 'improve', {
    applicable: items.length,
    answered,
    left,
    failure: result.failure,
  });
  return result.failure;
}

/**
 * The questions the solvers can verify (M41): two options or more, and none of the text's proven
 * defects (options holding the explanation, a table without headers): a verified answer never
 * makes a broken question studyable, and a leaked explanation would give the answer away. A
 * question is checked with its case and pictures, never from its words alone (A1, A2).
 */
const verifiable = (work: Work) => {
  const view = shown(work);
  return seesAll(work) && view.options.length >= 2 && defectsNow(work, view).length === 0;
};

type AnswerItem = Parameters<typeof triageAnswers>[0][number];

/**
 * `verify` checks the answers the book prints; `findAnswer` proposes one where it prints none.
 * Each runs only on its own questions, under its own capability (DEC-54 §9).
 */
async function answersOf(items: AnswerItem[], settings: TriageSettings): Promise<TriageResult> {
  const { enhance, team } = settings;
  const printed = enhance.verifyAnswers ? items.filter((item) => item.file !== null) : [];
  const missing = enhance.findAnswer === true ? items.filter((item) => item.file === null) : [];
  const runs = await Promise.all([
    printed.length > 0 ? triageAnswers(printed, team, 'verify') : null,
    missing.length > 0 ? triageAnswers(missing, team, 'findAnswer') : null,
  ]);
  const done = runs.filter((run): run is TriageResult => run !== null);
  const byId = new Map(done.flatMap((run) => [...run.byId]));
  return { byId, failure: done.find((run) => run.failure)?.failure ?? null };
}

/** The meaning guard, then the answers: verified by the team, or new options checked once. */
async function settleAnswers(works: Work[], settings: TriageSettings): Promise<TriageResult> {
  const { enhance, team } = settings;
  const polished = enhance.polishText || enhance.spelling === true;
  const guarded = polished ? await guardMeaning(team.first, works) : null;
  if (!enhance.verifyAnswers && enhance.findAnswer !== true) {
    const checked = enhance.completeOptions > 0 ? await checkNewOptions(team.first, works) : null;
    await reportStep(settings.onStep, 'verify', 'off');
    return { byId: new Map(), failure: guarded ?? checked };
  }
  const items = works.filter(verifiable).map((work) => {
    const view = shown(work);
    const added = work.improved?.added ?? new Set<string>();
    const question = { ...asTriage(work.question.id, view), ...work.context };
    return { question, file: view.file, added };
  });
  const result = await answersOf(items, settings);
  const left = result.failure ? 0 : items.length - result.byId.size;
  const unseen = works.filter((work) => !seesAll(work)).length;
  const tally = { applicable: items.length, answered: result.byId.size, left, unseen };
  await reportStep(settings.onStep, 'verify', { ...tally, failure: result.failure });
  return { byId: result.byId, failure: guarded ?? result.failure };
}

/**
 * A question that was open stays open unless it ends with an answer (the triage settled it, or
 * the file printed it): as multiple choice with no answer it would only wait in review; open, it
 * is a topic card (DEC-34). Its options may be new or found in its text.
 */
function keptConversion(work: Work, triaged: Triaged | undefined) {
  const wasOpen = (work.row.options as unknown[]).length === 0;
  if (!wasOpen || !work.improved || work.improved.options.length === 0) return triaged;
  const answered = triaged ? triaged.outcome.kind !== 'unsettled' : shown(work).file !== null;
  if (answered) return triaged;
  work.improved = null;
  return undefined;
}

export interface TriageReport {
  /** Questions the AI changed (text, answer or both). */
  changed: number;
  /** Questions whose answer it settled, so nobody has to. */
  settled: number;
  failure: AiFailure | null;
}

/** The question's proven defects are the ones it has saved: nothing to write for them. */
function sameDefects(work: Work) {
  const now = defectsNow(work, shown(work));
  const saved = (work.row.review_reasons as ReviewReason[]).filter((r) => DEFECT_REASONS.has(r));
  return now.length === saved.length && now.every((reason) => saved.includes(reason));
}

/** Whether a question the AI left as it was still needs a new version: only its status may. */
const untouched = (work: Work, triaged: Triaged | undefined) =>
  !triaged && !work.improved && work.row.answer_provenance !== 'ai_suggested' && sameDefects(work);

/**
 * The AI's work on saved questions (DEC-33, DEC-34): organize those that need it, improve what
 * the owner chose, settle answers when asked, check the text again, and save each as its next
 * version (origin `ai_triage`; the original stays version 1). The owner's own answers and edits
 * are never touched. Used after every import with an AI, and by "check again" on a source.
 */
export async function triageRows(
  deps: Pick<SourcesDeps, 'questions' | 'blobs'>,
  owner: { ownerId: string; now: Date },
  rows: readonly QuestionRow[],
  settings: TriageSettings,
): Promise<TriageReport> {
  const works = worksOf(rows, await contextsOf(deps, owner.ownerId, rows));
  const improveFailure = await improveAll(works, settings);
  const result = await settleAnswers(works, settings);
  const report: TriageReport = {
    changed: 0,
    settled: 0,
    failure: improveFailure ?? result.failure,
  };
  for (const row of rows.filter((r) => isOpen(r) && !triageable(r)))
    await deps.questions.refreshStatus(owner, row);
  for (const work of works) {
    const triaged = keptConversion(work, result.byId.get(work.question.id));
    if (untouched(work, triaged)) {
      await deps.questions.refreshStatus(owner, work.row);
      continue;
    }
    const change = changeOf(work, triaged, settings.enhance.polishText);
    const reasons = work.row.review_reasons as ReviewReason[];
    await deps.questions.applyTriage(
      owner,
      { id: work.row.id, reasons, changes: work.row.ai_changes },
      change,
    );
    report.changed += 1;
    if (change.settled) report.settled += 1;
  }
  return report;
}
