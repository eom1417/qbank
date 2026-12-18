import { runStep as step } from './progress.js';
import type { AiFailure } from '../../providers/index.js';
import type { LessonDeps, LessonUsage } from '../use-cases/run-lesson.js';
import { assistDoubts, regionsToAsk } from './assist/assist-doubts.js';
import type { AssistUses } from './assist/accept-candidate.js';
import { runChecks } from './checks/run-checks.js';
import type { Detection, DetectedQuestion, FileLines, LineRole, OnStep } from './contract.js';
import { linkQuestions } from './link/link-questions.js';
import { withoutRendering, type MediaRender } from './link/media-ink.js';
import { toDetectedQuestions } from './link/to-detected.js';
import { readLines, type LinesReader } from './lines/read-lines.js';
import { classifyLines } from './roles/classify-lines.js';
import { noGuide, type GuideAt } from '../domain/document-map/guide.js';

// M39: the one detection path (plan §3). Seven steps, each reported to the import card; the
// rules draft, the generic checks decide, the AI helps only where a check failed, review last.

export interface DetectOptions {
  /** The user's AI for doubts (the "improve capture with AI" choice); null: rules and review. */
  lessons: LessonDeps | null;
  /** What its replies may be used for (A2): the roles of doubted lines, OCR fixes, or both. */
  uses?: AssistUses;
  onStep?: OnStep;
  /** The bench may pass cached lines; the import reads the file. */
  reader?: LinesReader;
  mediaRender?: MediaRender;
  /** The document map's guide (DEC-54): what each page's section says; none guides nothing. */
  guide?: GuideAt;
}

export interface DetectResult {
  detection: Detection;
  questions: DetectedQuestion[];
  usage: LessonUsage[];
  /** The AI stopped (a full subscription pauses, anything else is reported): rules kept. */
  stopped: { failure: AiFailure; resumeAfter: Date | null } | null;
}

const noStep: OnStep = () => Promise.resolve();

const usesOf = (options: DetectOptions): AssistUses => options.uses ?? { detect: true, ocr: true };

/** Steps 3–5 over the lines: roles, questions, doubts; each reported on its own. */
async function draft(
  fileName: string,
  file: FileLines,
  onStep: OnStep,
  options: Pick<DetectOptions, 'mediaRender' | 'guide'>,
  given?: LineRole[],
) {
  const guide = options.guide ?? noGuide;
  const roles = await step(
    onStep,
    'roles',
    async () => given ?? classifyLines(file, guide),
    (r) => `${r.filter((one) => one.role === 'label').length} numbered`,
  );
  const questions = await step(
    onStep,
    'link',
    () => linkQuestions(fileName, file, roles, options.mediaRender, guide),
    (q) => `${q.length} questions`,
  );
  const doubts = await step(
    onStep,
    'check',
    async () => runChecks(file, roles, questions, guide),
    (d) => `${d.length} doubts`,
  );
  return { roles, questions, doubts };
}

type Draft = Awaited<ReturnType<typeof draft>>;
type Helped = Pick<DetectResult, 'usage' | 'stopped'> & {
  current: Draft;
  corrections: Map<number, string>;
  assist: Detection['assist'];
};

/** Step 6 skipped: the rules' reading stands, and the card says why nothing was asked. */
async function unassisted(onStep: OnStep, first: Draft, note: string): Promise<Helped> {
  await onStep({ step: 'assist', status: 'skipped', done: 0, total: 0, note });
  return { current: first, corrections: new Map(), assist: null, usage: [], stopped: null };
}

/** Step 6: the AI on the doubts worth asking about; the rules' reading where it did harm. */
async function assisted(
  fileName: string,
  file: FileLines,
  first: Draft,
  lessons: LessonDeps,
  options: DetectOptions,
): Promise<Helped> {
  const onStep = options.onStep ?? noStep;
  const guide = options.guide ?? noGuide;
  const reread = async (roles: LineRole[]) => {
    const questions = await linkQuestions(fileName, file, roles, withoutRendering, guide);
    return { roles, questions, doubts: runChecks(file, roles, questions, guide) };
  };
  const { candidate, usage, failure, resumeAfter } = await assistDoubts(
    lessons,
    fileName,
    { file, roles: first.roles, doubts: first.doubts },
    reread,
    (done, total) => onStep({ step: 'assist', status: 'running', done, total, note: null }),
    usesOf(options),
  );
  const { roles, accepted, rejected, corrections } = candidate;
  const current = accepted > 0 ? await draft(fileName, file, noStep, options, roles) : first;
  await onStep({
    step: 'assist',
    status: failure ? 'failed' : 'done',
    done: first.doubts.length - current.doubts.length,
    total: first.doubts.length,
    note: failure ?? `${accepted} used, ${rejected.length} set aside`,
  });
  const stopped = failure ? { failure, resumeAfter } : null;
  return { current, corrections, assist: { accepted, rejected }, usage, stopped };
}

export async function detect(fileName: string, options: DetectOptions): Promise<DetectResult> {
  const onStep = options.onStep ?? noStep;
  await onStep({ step: 'inspect', status: 'done', done: 1, total: 1, note: null });
  const file = await step(
    onStep,
    'read',
    () => readLines(fileName, options.reader),
    (read) => `${read.pages.length} pages, ${read.lines.length} lines`,
  );
  const first = await draft(fileName, file, onStep, options);
  const worthAsking = regionsToAsk(file, first, usesOf(options)).length > 0;
  const { current, corrections, assist, usage, stopped } =
    options.lessons && worthAsking
      ? await assisted(fileName, file, first, options.lessons, options)
      : await unassisted(onStep, first, options.lessons ? 'nothing to help with' : 'AI off');
  const detection: Detection = { file, ...current, corrections, assist };
  return { detection, questions: toDetectedQuestions(detection), usage, stopped };
}
