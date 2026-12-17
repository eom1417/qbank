import type { MappedPage, PageKind } from '../../../../../contracts/document-map.js';
import type { FileLines, LineRole, Role } from '../../detection/contract.js';
import { splitColumns } from '../columns.js';

// B (DEC-49): the local map, from what the M39 reading already found: each line's role, where its
// words came from, and the page's pictures. No page is read again and nothing is sent anywhere.

/** Roles that make a page a page of questions. */
const QUESTION_ROLES: ReadonlySet<Role> = new Set(['label', 'stem', 'option', 'answer']);
/** A kind takes the page when its lines are at least this share of the page's own lines. */
const MAJORITY = 0.5;
/** Two kinds each at least this share make a mixed page. */
const SHARE = 0.25;

type Counts = Map<string, number>;

function countsOf(roles: readonly Role[]): Counts {
  const counts: Counts = new Map();
  for (const role of roles) {
    const group = QUESTION_ROLES.has(role) ? 'questions' : role;
    counts.set(group, (counts.get(group) ?? 0) + 1);
  }
  return counts;
}

const BY_ROLE: Readonly<Record<string, PageKind>> = {
  questions: 'questions',
  key_table: 'answer_key',
  explanation: 'explanations',
  case: 'cases',
  note: 'notes',
};

/** The kind the ranked role groups give: one majority, two strong ones, or none. */
function kindOfRanked(ranked: readonly [string, number][], total: number, page: number): PageKind {
  const [top, second] = ranked;
  if (!top) return 'unknown';
  const share = (n: number) => n / total;
  if (second && share(second[1]) >= SHARE && share(top[1]) < MAJORITY + SHARE) return 'mixed';
  const byRole = share(top[1]) >= MAJORITY ? BY_ROLE[top[0]] : undefined;
  if (byRole) return byRole;
  return top[0] === 'heading' && page <= 2 ? 'cover' : 'unknown';
}

/** The page's kind from its lines' roles (filler aside), its number and its pictures. */
export function kindOf(roles: readonly Role[], page: number, pictures: number): PageKind {
  const own = roles.filter((role) => role !== 'filler');
  if (own.length === 0) return pictures > 0 ? 'unknown' : 'blank';
  const ranked = [...countsOf(own)].sort((a, b) => b[1] - a[1]);
  return kindOfRanked(ranked, own.length, page);
}

function readingOf(sources: readonly string[]): MappedPage['reading'] {
  const text = sources.includes('text');
  const ocr = sources.includes('ocr') || sources.includes('picture');
  if (text && ocr) return 'mixed';
  if (text) return 'text';
  return ocr ? 'ocr' : 'none';
}

function numbersOf(roles: readonly LineRole[]): MappedPage['numbers'] {
  const numbers = roles.flatMap((role) =>
    role.role === 'label' && role.number !== undefined ? [role.number] : [],
  );
  const [first] = numbers;
  const last = numbers.at(-1);
  return first === undefined || last === undefined ? null : { first, last };
}

/** Every page of the read range with what the local reading saw on it. */
export function localPages(file: FileLines, roles: readonly LineRole[]): MappedPage[] {
  const roleOf = new Map(roles.map((role) => [role.line, role]));
  const unitsOf = new Map(file.units.pages.map((units) => [units.size.page, units.units]));
  return file.pages.map((text) => {
    const lines = file.lines.filter((line) => line.page === text.page);
    const pageRoles = lines.flatMap((line) => roleOf.get(line.id) ?? []);
    const units = unitsOf.get(text.page) ?? [];
    const images = units.filter((u) => u.kind === 'image' && u.imageClass !== 'handwriting');
    const tables = images.filter((unit) => unit.imageClass === 'table').length;
    const pictures = images.length - tables;
    return {
      page: text.page,
      kind: kindOf(
        pageRoles.map((role) => role.role),
        text.page,
        images.length,
      ),
      columns: Math.min(4, splitColumns(text, text.words).length),
      reading: readingOf(lines.map((line) => line.source)),
      numbers: numbersOf(pageRoles),
      pictures,
      tables,
      by: 'local' as const,
    };
  });
}
