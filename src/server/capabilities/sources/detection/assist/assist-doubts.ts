// M39 step 6: the AI's help on the doubts. Each doubt's region is asked of lesson D3.roles (text
// only: line ids and their words); a region's roles replace the rules' roles only when the file
// keeps its printed evidence with them (./accept-candidate.ts).
// A lesson failure stops the step: what was done so far is returned with the failure.
import { createHash } from 'node:crypto';
import type { AiFailure } from '../../../providers/index.js';
import { regionText, rolesLesson, type RolesInput } from '../../domain/pipeline/lessons/roles.js';
import { SHEET_LIMIT } from '../../domain/pipeline/sheet-layout.js';
import {
  runLesson,
  type LessonDeps,
  type LessonItem,
  type LessonUsage as CallUsage,
} from '../../use-cases/run-lesson.js';
import type { Doubt, FileLines, LineRole } from '../contract.js';
import { proposalOf, type Proposal } from './accept.js';
import {
  acceptCandidate,
  type AssistUses,
  type Candidate,
  type Reread,
} from './accept-candidate.js';
import { ocrRegions, regionsOf } from './regions.js';
import { regionImage } from './region-image.js';

export interface Assisted {
  /** The file with every region that did no harm, and the regions left out. */
  candidate: Candidate;
  /** Every call, as made: the job sums them with its earlier runs (`sumUsage`). */
  usage: CallUsage[];
  failure: AiFailure | null;
  resumeAfter: Date | null;
}

async function itemOf(
  fileName: string,
  file: FileLines,
  region: number[],
): Promise<LessonItem<RolesInput>> {
  const shown = region.flatMap((id) => {
    const line = file.lines[id];
    return line ? [{ id, text: line.text, ocr: line.source !== 'text' }] : [];
  });
  const text = regionText(shown);
  const crop = await regionImage(fileName, file, region);
  const fingerprint = createHash('sha256')
    .update(`${fileName}\n${text}\n${crop?.fingerprint ?? ''}`)
    .digest('hex');
  return { input: { lines: region }, fingerprint, image: crop?.image ?? null, text };
}

/** The distinct regions worth asking about: the doubts' (detection help), the OCR's (fixes). */
export function regionsToAsk(
  file: FileLines,
  source: { roles: readonly LineRole[]; doubts: readonly Doubt[] },
  uses: AssistUses,
) {
  const doubted = uses.detect
    ? source.doubts
        .filter((doubt) => !doubt.harmless)
        .flatMap((doubt) => regionsOf(doubt, source.roles, file.lines.length))
    : [];
  // An OCR line already shown with a doubt's region is not asked about twice.
  const shown = new Set(doubted.flat());
  const ocr = uses.ocr ? ocrRegions(file).filter((run) => run.some((id) => !shown.has(id))) : [];
  const regions = [...doubted, ...ocr];
  return [...new Map(regions.map((region) => [region.join(), region])).values()];
}

/** The lesson as this job may send it (A2): it serves only the features the user allowed. */
export function rolesLessonFor(uses: AssistUses) {
  const capability = [
    ...(uses.detect ? ['detect' as const] : []),
    ...(uses.ocr ? ['ocr' as const] : []),
  ];
  return { ...rolesLesson, capability };
}

/**
 * Asks the lesson about every doubt's region, a sheet at a time, reporting progress after each.
 * What it proposes is then taken region by region; an OCR spelling fix goes with its region.
 */
export async function assistDoubts(
  deps: LessonDeps,
  fileName: string,
  source: { file: FileLines; roles: LineRole[]; doubts: Doubt[] },
  reread: Reread,
  onProgress: (done: number, total: number) => Promise<void>,
  uses: AssistUses = { detect: true, ocr: true },
): Promise<Assisted> {
  const { file, roles } = source;
  const regions = regionsToAsk(file, source, uses);
  const lesson = rolesLessonFor(uses);
  const local = new Map(roles.map((role) => [role.line, role]));
  const proposals: Proposal[] = [];
  const usage: CallUsage[] = [];
  let failure: AiFailure | null = null;
  let resumeAfter: Date | null = null;
  for (let at = 0; at < regions.length && !failure; at += SHEET_LIMIT) {
    const sheet = regions.slice(at, at + SHEET_LIMIT);
    const items = await Promise.all(sheet.map((region) => itemOf(fileName, file, region)));
    const run = await runLesson(deps, lesson, items);
    usage.push(...run.usage);
    run.results.forEach((done, index) => {
      if (done?.status === 'answered')
        proposals.push(proposalOf(file, sheet[index] ?? [], local, done.output));
    });
    ({ failure, resumeAfter } = run);
    if (!failure) await onProgress(Math.min(regions.length, at + SHEET_LIMIT), regions.length);
  }
  const candidate = await acceptCandidate(file, await reread(roles), proposals, reread, uses);
  return { candidate, usage, failure, resumeAfter };
}
