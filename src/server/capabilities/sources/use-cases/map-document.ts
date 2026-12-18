import { createHash } from 'node:crypto';
import type {
  DocumentMap,
  MapStrategy,
  PageKind,
  SectionPattern,
} from '../../../../contracts/document-map.js';
import { readScan } from '../adapters/readers.js';
import { renderRegion } from '../adapters/region-image.js';
import { localEvidence, proposedEvidence } from '../domain/document-map/evidence.js';
import { localPages, type Survey } from '../domain/document-map/local-map.js';
import { contradictionsOf, mergedPages } from '../domain/document-map/merge.js';
import {
  aiSample,
  expandSample,
  scanExpansion,
  scanSample,
} from '../domain/document-map/sampling.js';
import { mapOf, type SectionEvidence } from '../domain/document-map/sections.js';
import type { PageText } from '../domain/page.js';
import { pageMapLesson } from '../domain/pipeline/lessons/page-map.js';
import type { RgbImage } from '../domain/pipeline/rgb-image.js';
import { runLesson, type LessonDeps, type LessonItem, type LessonUsage } from './run-lesson.js';

// DEC-54 §3: the Document Map, made first. Local: the survey's own words, plus a bounded OCR sample
// of scanned runs. AI first: a small sample of pages asked for their kind and pattern, borne out
// on their own words (no local mapper, no detection first). Hybrid: local, then the AI for the
// sections left unsettled. Every strategy gives the one validated map.

/** A scanned page's picture for the AI: at reading resolution, one page per request. */
const SCAN_DPI = 110;
/** A text page's words sent at most (enough to show its labels, options and answers). */
const TEXT_CHARS = 3000;
/** Pages shown to the AI first, and at most once the sample grows on contradiction. */
const AI_FIRST = 6;
const AI_MAX = 12;

export interface MapDeps {
  /** The user's AI, when mapping with it is allowed; null maps locally. */
  lessons: LessonDeps | null;
  readScan?: (file: string, page: number) => Promise<PageText>;
  render?: (file: string, page: PageText) => Promise<RgbImage>;
}

export interface MapRun {
  map: DocumentMap;
  usage: LessonUsage[];
  /** Scanned pages the map read by OCR: kept as their readings, never read twice. */
  read: PageText[];
}

const scanOf = (deps: MapDeps) => deps.readScan ?? ((file, page) => readScan(file, page, 'auto'));

/** The survey with these scanned pages read by OCR. */
async function readSample(file: string, survey: Survey, pages: readonly number[], deps: MapDeps) {
  const read = await Promise.all(pages.map((page) => scanOf(deps)(file, page).catch(() => null)));
  const byPage = new Map(read.flatMap((page) => (page ? [[page.page, page] as const] : [])));
  return {
    ...survey,
    pages: survey.pages.map((page) => byPage.get(page.page) ?? page),
    sampled: new Set([...survey.sampled, ...byPage.keys()]),
  };
}

/** The local survey: its scanned runs sampled by OCR, and once more where samples disagree. */
async function sampledSurvey(file: string, survey: Survey, deps: MapDeps) {
  const first = await readSample(file, survey, scanSample(survey.scanned), deps);
  const kinds = new Map(
    localPages(first).pages.flatMap((p) =>
      first.sampled.has(p.page) ? [[p.page, p.kind] as const] : [],
    ),
  );
  const more = scanExpansion(survey.scanned, kinds);
  return more.length > 0 ? readSample(file, first, more, deps) : first;
}

const fingerprintOf = (page: number, data: Buffer | string) =>
  createHash('sha256').update(`map:${page}:`).update(data).digest('hex');

async function itemOf(file: string, survey: Survey, page: number, deps: MapDeps) {
  const text = survey.pages.find((p) => p.page === page);
  const words = (text?.words ?? []).map((word) => word.text).join(' ');
  if (!survey.scanned.has(page) || !text) {
    const own = words.slice(0, TEXT_CHARS);
    return { input: { page }, fingerprint: fingerprintOf(page, own), image: null, text: own };
  }
  const render =
    deps.render ??
    ((name: string, at: PageText) =>
      renderRegion(name, at.page, { x0: 0, y0: 0, x1: at.width, y1: at.height }, SCAN_DPI));
  const image = await render(file, text);
  return { input: { page }, fingerprint: fingerprintOf(page, image.data), image, text: null };
}

interface Asked {
  kinds: Map<number, PageKind>;
  patterns: Map<number, SectionPattern>;
  usage: LessonUsage[];
}

/** The AI's kind and pattern for each page shown; a scanned page is asked alone (legible). */
async function ask(file: string, survey: Survey, pages: readonly number[], deps: MapDeps) {
  const asked: Asked = { kinds: new Map(), patterns: new Map(), usage: [] };
  const lessons = deps.lessons;
  if (!lessons || pages.length === 0) return asked;
  const items = await Promise.all(pages.map((page) => itemOf(file, survey, page, deps)));
  const text = items.filter((item) => item.image === null);
  const batches: LessonItem<{ page: number }>[][] = [
    text,
    ...items.filter((i) => i.image).map((i) => [i]),
  ];
  for (const batch of batches.filter((b) => b.length > 0)) {
    const run = await runLesson(lessons, pageMapLesson, batch);
    asked.usage.push(...run.usage);
    run.results.forEach((result, index) => {
      const page = batch[index]?.input.page;
      if (result?.status !== 'answered' || page === undefined) return;
      asked.kinds.set(page, result.output.kind);
      if (result.output.pattern) asked.patterns.set(page, result.output.pattern);
    });
  }
  return asked;
}

const merge = (a: Asked, b: Asked): Asked => ({
  kinds: new Map([...a.kinds, ...b.kinds]),
  patterns: new Map([...a.patterns, ...b.patterns]),
  usage: [...a.usage, ...b.usage],
});

/** AI first: a small sample asked, grown where it contradicts the pages' own words. */
async function aiMap(file: string, survey: Survey, deps: MapDeps): Promise<MapRun | null> {
  const base = localPages(survey);
  const first = aiSample(base.pages, AI_FIRST);
  const sample = await readSample(
    file,
    survey,
    first.filter((p) => survey.scanned.has(p)),
    deps,
  );
  const asked = await ask(file, sample, first, deps);
  const room = AI_MAX - first.length;
  const more = expandSample(base.pages, first, contradictionsOf(base.pages, asked.kinds), room);
  const all = merge(asked, await ask(file, sample, more, deps));
  if (all.kinds.size === 0) return null;
  const own = localPages(sample);
  const pages = mergedPages(own.pages, all.kinds, 'ai');
  const evidence = proposedEvidence(own.signals, all.patterns, null);
  const sampled = [...all.kinds.keys()].sort((a, b) => a - b);
  const contradictions = contradictionsOf(own.pages, all.kinds);
  const map = mapOf('ai', pages, { sampled, contradictions, evidence });
  return { map, usage: all.usage, read: readPages(sample, survey) };
}

/** Pages the map read by OCR (not in the plain survey). */
const readPages = (now: Survey, before: Survey) =>
  now.pages.filter((page) => now.sampled.has(page.page) && !before.sampled.has(page.page));

/** Local, then (hybrid) the AI asked about one page of each section left unsettled. */
async function localMap(file: string, survey: Survey, deps: MapDeps, hybrid: boolean) {
  const sample = await sampledSurvey(file, survey, deps);
  const own = localPages(sample);
  const local: SectionEvidence = localEvidence(own.signals);
  const plain = mapOf('local', own.pages, { sampled: [], contradictions: [], evidence: local });
  const unsettled = plain.sections.filter((s) => s.kind === 'questions' && s.pattern === null);
  if (!hybrid || unsettled.length === 0)
    return { map: plain, usage: [], read: readPages(sample, survey) };
  const asked = await ask(
    file,
    sample,
    unsettled.slice(0, AI_FIRST).map((s) => s.from),
    deps,
  );
  if (asked.kinds.size === 0)
    return { map: plain, usage: asked.usage, read: readPages(sample, survey) };
  const evidence = proposedEvidence(own.signals, asked.patterns, local);
  const sampled = [...asked.kinds.keys()];
  const pages = mergedPages(own.pages, asked.kinds, 'hybrid');
  const map = mapOf('hybrid', pages, { sampled, contradictions: [], evidence });
  return { map, usage: asked.usage, read: readPages(sample, survey) };
}

/** The document's map by the chosen strategy; the local map when the AI may not be asked. */
export async function mapDocument(
  file: string,
  survey: Survey,
  strategy: MapStrategy,
  deps: MapDeps,
): Promise<MapRun> {
  const used = deps.lessons ? strategy : 'local';
  if (used === 'ai') {
    const ai = await aiMap(file, survey, deps);
    // Nothing the AI answered: the local map, and the report says the map is local.
    if (ai) return ai;
  }
  return localMap(file, survey, deps, used === 'hybrid');
}
