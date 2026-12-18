import type { DetectResult } from './detect.js';

// DEC-54 §6: bounded source recovery. A settled chapter that prints more answers than the
// questions read in it (the `expected_question` check) gets one more local reading of its pages
// with their pictures read for words: a question may be printed as a picture. The second reading
// is kept only when it reads more questions and holds no more of them; never a third.

/** Pages read again: a short chapter's pages whose pictures were kept unread. */
export function recoveryPages(found: DetectResult, readPicture: (page: number) => boolean) {
  const pages = found.detection.doubts
    .filter((doubt) => doubt.check === 'expected_question')
    .flatMap((doubt) => doubt.pages ?? []);
  return new Set(pages.filter((page) => !readPicture(page)));
}

const heldDoubts = (result: DetectResult) =>
  result.detection.doubts.filter((doubt) => !doubt.harmless).length;

const shortChapters = (result: DetectResult) =>
  result.detection.doubts.filter((doubt) => doubt.check === 'expected_question').length;

/** The second reading reads more and doubts no more: it replaces the first. */
const better = (again: DetectResult, first: DetectResult) =>
  again.questions.length > first.questions.length &&
  shortChapters(again) < shortChapters(first) &&
  heldDoubts(again) <= heldDoubts(first) &&
  again.stopped === null;

/**
 * The detection, then (only where a settled chapter is short and its pictures were not read)
 * one more reading with those pages' pictures read. `read` runs the detection with the pictures
 * of the pages it is given read too.
 */
export async function withRecovery(
  read: (alsoRead: ReadonlySet<number>) => Promise<DetectResult>,
  readPicture: (page: number) => boolean,
): Promise<DetectResult & { recovered: number[] }> {
  const first = await read(new Set());
  const pages = recoveryPages(first, readPicture);
  if (pages.size === 0) return { ...first, recovered: [] };
  const again = await read(pages);
  const usage = [...first.usage, ...again.usage];
  return better(again, first)
    ? { ...again, usage, recovered: [...pages] }
    : { ...first, usage, recovered: [] };
}
