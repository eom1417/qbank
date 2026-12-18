import { questionLabel } from '../../domain/labels.js';
import { caseGroups, namesQuestions } from '../../domain/pipeline/case.js';
import type { QuestionFrame } from '../../domain/pipeline/placement.js';
import type { VirtualText } from '../../domain/pipeline/virtual-text.js';
import type { FileLines, LineRole } from '../contract.js';
import type { GuideAt } from '../../domain/document-map/guide.js';
import { sameParagraph, toTextLine, type Measure } from './geometry.js';

// M39 step 3: a block before two or more questions that refer to it is their case, by the one
// case rule (its cue, then the questions in its range or whose stems lean on it).

const QUESTION_PART = new Set(['stem', 'option', 'answer']);

/** Each labelled question as the case rule reads it: its stem text and where it ends. */
function framesOf(file: FileLines, roles: readonly LineRole[]): QuestionFrame[] {
  const labels = roles.filter((role) => role.role === 'label');
  return labels.map((label, index) => {
    const end = labels[index + 1]?.line ?? roles.length;
    const own = roles.slice(label.line + 1, end).filter((role) => QUESTION_PART.has(role.role));
    const text = (id: number) => file.lines[id]?.text ?? '';
    const head = text(label.line);
    const stem = own.filter((role) => role.role === 'stem').map((role) => text(role.line));
    const stemText = [questionLabel(head)?.text ?? head, ...stem].join(' ');
    const endAt = own.at(-1)?.line ?? label.line;
    return {
      number: label.number ?? 0,
      stem: stemText,
      stemAt: label.line,
      endAt,
      options: [],
      spans: [],
    };
  });
}

/**
 * The explanation's last paragraph before the label at `label`: the lines back to a paragraph
 * break. A printed answer's explanation running on with no break up to the label is all that
 * answer's (M50: PREP 2022 Q1's "Correct Answer: D" and its explanation), unless it names the
 * questions it covers ("Match all food with food proteins (556-559):").
 */
function paragraphBefore(
  file: FileLines,
  roles: readonly LineRole[],
  measure: Measure,
  label: number,
) {
  const block: number[] = [];
  for (let id = label - 1; roles[id]?.role === 'explanation'; id--) {
    block.push(id);
    const line = file.lines[id];
    if (line && !sameParagraph(measure, file.lines[id - 1], line)) return block;
  }
  const afterAnswer = roles[label - block.length - 1]?.role === 'answer';
  const text = block.map((id) => file.lines[id]?.text ?? '').join(' ');
  return afterAnswer && !namesQuestions(text) ? [] : block;
}

/** Lines no question part claims for sure: unplaced text, and the paragraph before a label. */
function freeLines(
  file: FileLines,
  roles: readonly LineRole[],
  measure: Measure,
  guide: GuideAt,
): Set<number> {
  const free = new Set<number>();
  roles.forEach((role) => {
    const weak =
      role.confidence <= 0.5 &&
      ['unknown', 'heading', 'explanation'].includes(role.role) &&
      !mappedExplanation(file, role, guide);
    if (weak) free.add(role.line);
    if (role.role !== 'label') return;
    // A paragraph that names the questions it covers is a case, whatever the map prints.
    const block = paragraphBefore(file, roles, measure, role.line);
    const named = namesQuestions(block.map((id) => file.lines[id]?.text ?? '').join(' '));
    for (const id of block) {
      const before = roles[id];
      if (before && (named || !mappedExplanation(file, before, guide))) free.add(id);
    }
  });
  return free;
}

/** An explanation line where the map prints explanations after each answer: never a case. */
const mappedExplanation = (file: FileLines, role: LineRole, guide: GuideAt) =>
  role.role === 'explanation' &&
  guide(file.lines[role.line]?.page ?? 0)?.pattern?.explanation === 'after_answer';

/** Re-reads the free blocks the case rule finds before the questions they cover as `case`. */
export function markCases(
  file: FileLines,
  roles: LineRole[],
  measure: Measure,
  guide: GuideAt = () => null,
): void {
  const text: VirtualText = {
    lines: file.lines.map((line) => ({
      line: toTextLine(line),
      unitId: line.unitId,
      fromPicture: line.source === 'picture',
    })),
    order: new Map(),
    units: new Map(),
    covers: new Set(),
  };
  const free = freeLines(file, roles, measure, guide);
  for (const group of caseGroups(framesOf(file, roles), text, free)) {
    for (let id = group.from; id < group.to; id++)
      if (free.has(id)) roles[id] = { line: id, role: 'case', confidence: 0.7 };
  }
}
