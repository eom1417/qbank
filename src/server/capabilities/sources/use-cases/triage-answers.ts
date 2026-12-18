import type { AiCapability } from '../../../../contracts/ai-capabilities.js';
import type { AiFailure, AiProvider } from '../../providers/index.js';
import { mapWithLimit } from '../../../platform/concurrency.js';
import { askInParts } from './ask-batch.js';
import { contextBatches, partsOf, reversed, type TriageQuestion } from '../domain/triage/batch.js';
import { JUDGE_PROMPT, JudgeReply, judgeText, verdictsOf } from '../domain/triage/judge.js';
import type { Disputed, Verdict } from '../domain/triage/judge.js';
import { SOLVE_PROMPT, SolveReply, solutionsOf, solveText } from '../domain/triage/solve.js';
import type { Solution } from '../domain/triage/solve.js';
import { decide, needsJudge, type Outcome, type Votes } from '../domain/triage/verdict.js';

/** Requests in flight at once on one subscription. */
const PARALLEL = 3;

export interface TriageItem {
  question: TriageQuestion;
  /** The file's answer, if it has one; the solvers never see it. */
  file: string | null;
  /** Letters of options the improvement added. */
  added: ReadonlySet<string>;
}

/** The models of one triage: two independent solvers and a judge for disagreements. */
export interface TriageRoles {
  first: AiProvider;
  second: AiProvider;
  judge: AiProvider;
}

export interface Triaged {
  outcome: Outcome;
  first: Solution;
  second: Solution;
  judge: Verdict | null;
}

export interface TriageResult {
  byId: Map<string, Triaged>;
  /** Why the AI stopped, when it did; questions it did not finish are left out of `byId`. */
  failure: AiFailure | null;
}

type Solved = { solutions: Map<string, Solution>; failure: AiFailure | null };

type Shown = { question: TriageQuestion; back: Map<string, string> | null };

/** One part's answers, in the original letters (the second solver saw them reversed). */
function solvedPart(part: readonly Shown[], reply: SolveReply): [string, Solution][] {
  const found = solutionsOf(
    reply,
    part.map((entry) => entry.question),
  );
  return part.map(({ question, back }): [string, Solution] => {
    const solution = found.get(question.id) ?? { letter: null, why: '' };
    const letter = solution.letter && back ? (back.get(solution.letter) ?? null) : solution.letter;
    return [question.id, { ...solution, letter }];
  });
}

/** One solver over every question, in batches; the second sees the options reversed. */
export async function solveAll(
  provider: AiProvider,
  questions: TriageQuestion[],
  flip: boolean,
  serves: AiCapability | readonly AiCapability[] = 'verify',
) {
  const replies = await mapWithLimit(contextBatches(questions), PARALLEL, async (batch) => {
    const shown: Shown[] = batch.map((question) =>
      flip ? reversed(question) : { question, back: null },
    );
    const parts = await askInParts(provider, shown, (part) => ({
      name: 'solve_questions',
      capability: serves,
      system: SOLVE_PROMPT,
      parts: partsOf(solveText(part.map((entry) => entry.question)), part),
      schema: SolveReply,
    }));
    return parts.map(({ part, reply }) =>
      reply === null || reply.ok
        ? { failure: null, solutions: reply ? solvedPart(part, reply.value) : [] }
        : { failure: reply.failure, solutions: [] as [string, Solution][] },
    );
  });
  const all = replies.flat();
  return {
    solutions: new Map(all.flatMap((reply) => reply.solutions)),
    failure: all.find((reply) => reply.failure)?.failure ?? null,
  } satisfies Solved;
}

async function judgeAll(provider: AiProvider, disputes: Disputed[], serves: AnswerCapability) {
  const replies = await mapWithLimit(contextBatches(disputes), PARALLEL, async (batch) => {
    const parts = await askInParts(provider, batch, (part) => ({
      name: 'judge_questions',
      capability: serves,
      system: JUDGE_PROMPT,
      parts: partsOf(judgeText(part), part),
      schema: JudgeReply,
    }));
    return parts.map(({ part, reply }) =>
      reply === null || reply.ok
        ? { failure: null, verdicts: reply ? [...verdictsOf(reply.value, part)] : [] }
        : { failure: reply.failure, verdicts: [] as [string, Verdict][] },
    );
  });
  const all = replies.flat();
  return {
    verdicts: new Map(all.flatMap((reply) => reply.verdicts)),
    failure: all.find((reply) => reply.failure)?.failure ?? null,
  };
}

const votesOf = (item: TriageItem, first: Solution, second: Solution): Votes => ({
  file: item.file,
  first: first.letter,
  second: second.letter,
});

function disputesOf(items: TriageItem[], first: Solved, second: Solved): Disputed[] {
  return items.flatMap((item) => {
    const a = first.solutions.get(item.question.id);
    const b = second.solutions.get(item.question.id);
    if (!a || !b || !needsJudge(votesOf(item, a, b))) return [];
    const file = { from: 'source file', letter: item.file, why: '' };
    const candidates = [
      ...(item.file ? [file] : []),
      { from: 'solver 1', ...a },
      { from: 'solver 2', ...b },
    ];
    return [{ question: item.question, candidates }];
  });
}

/**
 * The triage of answers (DEC-33): two solvers answer every question blind and in parallel, the
 * judge looks only at disagreements, and `decide` turns the votes into an outcome per question.
 */
/** What settling answers serves: checking a printed answer, or finding a missing one. */
export type AnswerCapability = Extract<AiCapability, 'verify' | 'findAnswer'>;

export async function triageAnswers(
  items: TriageItem[],
  roles: TriageRoles,
  serves: AnswerCapability = 'verify',
): Promise<TriageResult> {
  const questions = items.map((item) => item.question);
  const [first, second] = await Promise.all([
    solveAll(roles.first, questions, false, serves),
    solveAll(roles.second, questions, true, serves),
  ]);
  const judged = await judgeAll(roles.judge, disputesOf(items, first, second), serves);
  const byId = settled(items, first, second, judged);
  return { byId, failure: first.failure ?? second.failure ?? judged.failure };
}

type Judged = Awaited<ReturnType<typeof judgeAll>>;

/** Each question both solvers answered, decided with the judge where they disagree. */
function settled(items: TriageItem[], first: Solved, second: Solved, judged: Judged) {
  const byId = new Map<string, Triaged>();
  for (const item of items) {
    const id = item.question.id;
    const a = first.solutions.get(id);
    const b = second.solutions.get(id);
    if (!a || !b) continue;
    const judge = judged.verdicts.get(id) ?? null;
    const disputed = needsJudge(votesOf(item, a, b));
    if (disputed && !judge && judged.failure) continue;
    byId.set(id, {
      outcome: decide(votesOf(item, a, b), judge, item.added),
      first: a,
      second: b,
      judge,
    });
  }
  return byId;
}
