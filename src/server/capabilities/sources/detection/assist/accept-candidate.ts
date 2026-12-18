// A1: the rules' reading of the file is the baseline; a region's proposal is taken whole when
// the file, linked again with it, keeps every printed answer, option, word and picture where it
// was, and left out whole otherwise. A region left out keeps its doubts, so it stays in review.
import type { FileLines, LineRole, Role } from '../contract.js';
import type { Proposal, Rejection } from './accept.js';
import { harmOf, type Reading } from './evidence-kept.js';

export interface Candidate extends Reading {
  corrections: Map<number, string>;
  /** Regions whose proposal was taken. */
  accepted: number;
  /** Regions left out, with their lines and why. */
  rejected: { lines: number[]; reason: Rejection }[];
}

/** Links and checks the whole file again with other roles. */
export type Reread = (roles: LineRole[]) => Promise<Reading>;

const FURNITURE: ReadonlySet<Role> = new Set(['filler', 'heading', 'note', 'tag']);

/** The role of the nearest line that is not page furniture, walking by `step`. */
function neighbour(roles: readonly LineRole[], line: number, step: 1 | -1): Role | undefined {
  let at = line + step;
  while (FURNITURE.has(roles[at]?.role as Role)) at += step;
  return roles[at]?.role;
}

/** Page furniture between a question's options, or between them and their printed answer. */
function insideOptions(roles: readonly LineRole[], line: number): boolean {
  const next = neighbour(roles, line, 1);
  return neighbour(roles, line, -1) === 'option' && (next === 'option' || next === 'answer');
}

/** Between a question's stem or options and an option: a table's column headers, printed there. */
const aboveOption = (roles: readonly LineRole[], line: number) =>
  ['stem', 'option'].includes(neighbour(roles, line, -1) ?? '') &&
  neighbour(roles, line, 1) === 'option';

/**
 * A heading over words the rules did not read as furniture would end the question there. Inside
 * a question the line goes on with the part before it, in doubt; elsewhere it stays as it was.
 */
function headingOver(local: LineRole, roles: readonly LineRole[]): LineRole {
  if (local.role === 'unknown' || !aboveOption(roles, local.line)) return local;
  return { line: local.line, role: 'unknown', confidence: 0, byModel: true };
}

/**
 * One proposed role as it may stand. What cannot be right wherever it is leaves the line its
 * local role: a label or heading made of page furniture ("Question: 6" in a footer) inside a
 * question's options, and a `case` for one question's own words, which would take the vignette
 * out of its stem. What the rules read on a line the model agrees about stays with it.
 */
function settled(local: LineRole, proposed: LineRole, roles: readonly LineRole[]): LineRole {
  if (proposed.role === local.role) return { ...local, ...proposed };
  const cuts = proposed.role === 'heading' || proposed.role === 'label';
  if (cuts && FURNITURE.has(local.role)) return insideOptions(roles, local.line) ? local : proposed;
  if (proposed.role === 'heading') return headingOver(local, roles);
  const ownWords = local.role === 'stem' || local.role === 'label';
  return proposed.role === 'case' && ownWords ? local : proposed;
}

/** The roles with a proposal in place, each line judged among the proposal's own neighbours. */
function withProposal(roles: readonly LineRole[], proposal: Proposal): LineRole[] {
  const byLine = new Map(proposal.roles.map((role) => [role.line, role]));
  const proposed = roles.map((local) => byLine.get(local.line) ?? local);
  return roles.map((local) => {
    const role = byLine.get(local.line);
    return role ? settled(local, role, proposed) : local;
  });
}

const reads = (role: LineRole) => [role.role, role.letter, role.letters, role.number].join();

/** Proposals that read a shared line differently: none of them can be trusted over the rules. */
function contradicted(roles: readonly LineRole[], proposals: readonly Proposal[]): Set<Proposal> {
  const readings = new Map<number, Map<string, Proposal[]>>();
  for (const proposal of proposals) {
    const named = new Set(proposal.roles.map((role) => role.line));
    for (const role of withProposal(roles, proposal).filter((one) => named.has(one.line))) {
      const line = readings.get(role.line) ?? new Map<string, Proposal[]>();
      line.set(reads(role), [...(line.get(reads(role)) ?? []), proposal]);
      readings.set(role.line, line);
    }
  }
  const split = [...readings.values()].filter((line) => line.size > 1);
  return new Set(split.flatMap((line) => [...line.values()].flat()));
}

/** What the AI's reply may be used for (A2): the lines' roles, their OCR fixes, or both. */
export interface AssistUses {
  detect: boolean;
  ocr: boolean;
}
const BOTH: AssistUses = { detect: true, ocr: true };

/**
 * OCR fixes are taken on their own (A2): each is checked as a spelling fix of its OCR line, so it
 * needs no region's roles. A reply that named lines it was not shown gives none.
 */
function correctionsOf(proposals: readonly Proposal[]): Map<number, string> {
  const fixes = new Map<number, string>();
  for (const proposal of proposals) {
    if (proposal.rejection === 'unknown_line' || proposal.rejection === 'repeated_line') continue;
    proposal.corrections.forEach((text, id) => fixes.set(id, text));
  }
  return fixes;
}

/**
 * The baseline with every proposal that does no harm, one at a time in file order, each judged
 * against the file as the ones before it left it.
 */
export async function acceptCandidate(
  file: FileLines,
  baseline: Reading,
  proposals: readonly Proposal[],
  reread: Reread,
  uses: AssistUses = BOTH,
): Promise<Candidate> {
  const result: Candidate = {
    ...baseline,
    corrections: uses.ocr ? correctionsOf(proposals) : new Map(),
    accepted: 0,
    rejected: [],
  };
  if (!uses.detect) return result;
  const usable = proposals.filter((proposal) => proposal.rejection === null);
  const disputed = contradicted(baseline.roles, usable);
  const ordered = [...proposals].sort((a, b) => (a.region[0] ?? 0) - (b.region[0] ?? 0));
  for (const proposal of ordered) {
    const before = { roles: result.roles, questions: result.questions, doubts: result.doubts };
    const unusable = proposal.rejection ?? (disputed.has(proposal) ? 'contradicted' : null);
    const after = unusable ? before : await reread(withProposal(before.roles, proposal));
    const reason = unusable ?? harmOf(file, before, after);
    if (reason) {
      result.rejected.push({ lines: proposal.region, reason });
      continue;
    }
    Object.assign(result, after);
    result.accepted += 1;
  }
  return result;
}
