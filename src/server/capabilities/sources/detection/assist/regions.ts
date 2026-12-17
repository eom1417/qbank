// M39 step 6, A1: the region the AI is shown for one doubt: its lines with the whole question
// around them, from one printed answer or label to the next. Only the middle of a long
// explanation is left out; a region that still does not fit is not asked, and its doubt stays.
import type { Doubt, FileLines, LineRole, Role } from '../contract.js';

/** The most lines one region shows the model. */
const REGION_CAP = 60;
/** Lines kept at each end of an explanation whose middle is left out. */
const EXPLANATION_EDGE = 6;

/** Where one question ends and another begins. */
const EDGES: ReadonlySet<Role> = new Set(['label', 'answer']);

/** The nearest edge from `from` walking by `step`, or the last line inside the file. */
function edgeFrom(roles: ReadonlyMap<number, Role>, from: number, step: 1 | -1, last: number) {
  let at = from;
  while (at + step >= 0 && at + step <= last && !EDGES.has(roles.get(at) ?? 'unknown')) at += step;
  return at;
}

/** Lines far apart (two uses of one key entry) are separate places, each with its own context. */
function placesOf(lines: readonly number[]): number[][] {
  const sorted = [...new Set(lines)].sort((a, b) => a - b);
  const places: number[][] = [];
  for (const id of sorted) {
    const place = places.at(-1);
    if (place && id - (place.at(-1) ?? id) <= REGION_CAP) place.push(id);
    else places.push([id]);
  }
  return places;
}

const chunks = (lines: readonly number[]): number[][] =>
  Array.from({ length: Math.ceil(lines.length / REGION_CAP) }, (_, at) =>
    lines.slice(at * REGION_CAP, (at + 1) * REGION_CAP),
  );

/** The region without the middle of each explanation longer than its two edges. */
function withoutMiddles(
  region: readonly number[],
  roles: ReadonlyMap<number, Role>,
  asked: ReadonlySet<number>,
): number[] {
  const explains = (id: number | undefined) =>
    id !== undefined && roles.get(id) === 'explanation' && !asked.has(id);
  return region.filter((_, at) => {
    const around = region.slice(Math.max(0, at - EXPLANATION_EDGE), at + EXPLANATION_EDGE + 1);
    return around.length <= 2 * EXPLANATION_EDGE || !around.every(explains);
  });
}

/** One place's lines with their question around them; empty when that does not fit. */
function regionAround(place: readonly number[], roles: ReadonlyMap<number, Role>, last: number) {
  const first = place[0] ?? 0;
  const end = place.at(-1) ?? first;
  const start = first > 0 ? edgeFrom(roles, first - 1, -1, last) : 0;
  const stop = end < last ? edgeFrom(roles, end + 1, 1, last) : last;
  const whole = Array.from({ length: stop - start + 1 }, (_, at) => start + at);
  if (whole.length <= REGION_CAP) return whole;
  const shown = withoutMiddles(whole, roles, new Set(place));
  return shown.length <= REGION_CAP ? shown : [];
}

/**
 * The regions to ask about one doubt, each with its line ids ascending. A doubt longer than a
 * region on its own is shown whole, in parts; any other is shown with its full context or not
 * at all.
 */
export function regionsOf(doubt: Doubt, roles: readonly LineRole[], lineCount: number): number[][] {
  const last = lineCount - 1;
  const byLine = new Map(roles.map((role) => [role.line, role.role]));
  return placesOf(doubt.lines.filter((id) => id >= 0 && id <= last))
    .flatMap((place) =>
      place.length > REGION_CAP ? chunks(place) : [regionAround(place, byLine, last)],
    )
    .filter((region) => region.length > 0);
}

/** OCR confidence below which a line may hold a misread word worth a spelling fix. */
const UNSURE_OCR = 90;

/**
 * A2: the lines OCR read with doubt, in runs of their neighbours, so OCR fixes can be asked for
 * without the detection's help. Each region is at most one region's length.
 */
export function ocrRegions(file: FileLines): number[][] {
  const runs: number[][] = [];
  for (const line of file.lines) {
    if (line.source === 'text') continue;
    const run = runs.at(-1);
    if (run && line.id - (run.at(-1) ?? line.id) === 1 && run.length < REGION_CAP)
      run.push(line.id);
    else runs.push([line.id]);
  }
  return runs.filter((run) => run.some((id) => (file.lines[id]?.confidence ?? 100) < UNSURE_OCR));
}
