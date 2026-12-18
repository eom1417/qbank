import {
  DocumentMap,
  type MapStrategy,
  type PageKind,
} from '../../../../contracts/document-map.js';
import { renderRegion } from '../adapters/region-image.js';
import type { FileLines, LineRole } from '../detection/contract.js';
import { localPages } from '../domain/document-map/local-map.js';
import { expandSample, samplePages, SAMPLE_CAP } from '../domain/document-map/sampling.js';
import { contradictionsOf, mergedPages } from '../domain/document-map/merge.js';
import { mapOf } from '../domain/document-map/sections.js';
import { pageMapLesson } from '../domain/pipeline/lessons/page-map.js';
import type { RgbImage } from '../domain/pipeline/rgb-image.js';
import { runLesson, type LessonDeps, type LessonUsage } from './run-lesson.js';
import { createHash } from 'node:crypto';

// B (DEC-49): Inspect → Map. Local Only maps from the reading alone; Hybrid asks the AI about the
// pages the local map could not place; AI First asks it across the document first. All give the
// same validated, advisory map; a clear local reading is never overruled, only contradicted.

/** A page's small picture: enough to tell a key grid from questions, small on a contact sheet. */
const THUMB_DPI = 36;

export interface MapDeps {
  /** The user's AI, when mapping with it is allowed; null maps locally. */
  lessons: LessonDeps | null;
  render?: (
    file: string,
    page: number,
    size: { width: number; height: number },
  ) => Promise<RgbImage>;
}

export interface MapRun {
  map: DocumentMap;
  usage: LessonUsage[];
}

const thumb = (file: string, page: number, size: { width: number; height: number }) =>
  renderRegion(file, page, { x0: 0, y0: 0, x1: size.width, y1: size.height }, THUMB_DPI);

/** The AI's kind for each page shown; a page it could not settle is left out. */
async function askKinds(
  deps: MapDeps,
  file: FileLines,
  fileName: string,
  pages: readonly number[],
) {
  const lessons = deps.lessons;
  if (!lessons || pages.length === 0) return { kinds: new Map<number, PageKind>(), usage: [] };
  const render = deps.render ?? thumb;
  const items = await Promise.all(
    pages.map(async (page) => {
      const text = file.pages.find((p) => p.page === page);
      const image = await render(fileName, page, {
        width: text?.width ?? 1,
        height: text?.height ?? 1,
      });
      const fingerprint = createHash('sha256').update(`${page}:`).update(image.data).digest('hex');
      return { input: { page }, fingerprint, image, text: null };
    }),
  );
  const run = await runLesson(lessons, pageMapLesson, items);
  const kinds = new Map<number, PageKind>();
  run.results.forEach((result, index) => {
    const page = pages[index];
    if (result?.status === 'answered' && page !== undefined) kinds.set(page, result.output.kind);
  });
  return { kinds, usage: run.usage };
}

/** The document's map by the chosen strategy; the local map when the AI may not be asked. */
export async function mapDocument(
  fileName: string,
  file: FileLines,
  roles: readonly LineRole[],
  strategy: MapStrategy,
  deps: MapDeps,
): Promise<MapRun> {
  const local = localPages(file, roles);
  const used = deps.lessons ? strategy : 'local';
  if (used === 'local')
    return { map: mapOf('local', local, { sampled: [], contradictions: [] }), usage: [] };
  const first = samplePages(local, used);
  const asked = await askKinds(deps, file, fileName, first);
  const room = SAMPLE_CAP[used] - first.length;
  const more = expandSample(local, first, contradictionsOf(local, asked.kinds), room);
  const again = await askKinds(deps, file, fileName, more);
  const kinds = new Map([...asked.kinds, ...again.kinds]);
  // Only the pages the AI answered count as shown; with none, the map is the local one.
  const sampled = [...kinds.keys()].sort((a, b) => a - b);
  const contradictions = contradictionsOf(local, kinds);
  const strategyMade = sampled.length > 0 ? used : 'local';
  const pages = mergedPages(local, kinds, used);
  const built = mapOf(strategyMade, pages, { sampled, contradictions });
  const valid = DocumentMap.safeParse(built);
  const map = valid.success
    ? valid.data
    : mapOf('local', local, { sampled: [], contradictions: [] });
  return { map, usage: [...asked.usage, ...again.usage] };
}
