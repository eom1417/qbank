import type { Enhancements } from '../../../../contracts/ai-capabilities.js';
import type { AiFailure, AiProvider } from '../../providers/index.js';
import type { QuestionRow } from '../../questions/index.js';
import type { OnStep } from '../detection/contract.js';
import {
  CLASSIFY_PROMPT,
  ClassifyReply,
  SAME_QUESTION_PROMPT,
  SameQuestionReply,
  UPDATE_NOTE_PROMPT,
  UpdateNoteReply,
  classifyText,
  keyedText,
  canonicalLabel,
  labelName,
  listedName,
  pairsText,
} from '../domain/triage/extras.js';
import { askAll, firstById } from './ask-batch.js';
import type { SourcesDeps } from './deps.js';
import { emptyTally, reportStep, type Tally } from './enhance-steps.js';
import { asTriage, isOpen, type Option } from './triage-work.js';
import { writeNotes } from './write-notes.js';

type Deps = Pick<SourcesDeps, 'questions' | 'checkLink'>;
type Owner = { ownerId: string; now: Date };

const asked = (row: QuestionRow, index: number) =>
  asTriage(`q${index + 1}`, { stem: row.stem, options: row.options as Option[] });

/** The item a reply's id ("q3") names in its part. */
const named = <T>(part: readonly T[], id: string): T | undefined => part[Number(id.slice(1)) - 1];

/** A separate note when a key follows an older guideline (DEC-16: the key itself stays). */
async function updateNotes(deps: Deps, owner: Owner, rows: QuestionRow[], writer: AiProvider) {
  const keyed = rows.filter((row) => row.answer_letter !== null && row.update_note === null);
  const run = await askAll(
    writer,
    keyed,
    (part) => ({
      name: 'update_notes',
      capability: 'updates',
      system: UPDATE_NOTE_PROMPT,
      parts: [
        {
          type: 'text',
          text: keyedText(
            part.map((row, index) => ({
              question: asked(row, index),
              answer: row.answer_letter ?? '',
            })),
          ),
        },
      ],
      schema: UpdateNoteReply,
    }),
    async (part, value) => {
      const used: QuestionRow[] = [];
      for (const note of firstById(value.notes)) {
        const row = named(part, note.id);
        if (!row) continue;
        used.push(row);
        if (note.outdated && note.note) await deps.questions.applyUpdateNote(owner, row, note.note);
      }
      return used;
    },
  );
  return { applicable: keyed.length, ...run } satisfies Tally;
}

/** A reply's listed labels as the account's tag names, each once (M41, M50). */
function labelsOf(labels: readonly string[], known: readonly string[]): string[] {
  const names = labels.flatMap((label) => {
    const name = listedName(labelName(label));
    return name ? [canonicalLabel(name, known)] : [];
  });
  return names.filter(
    (name, at) => names.findIndex((n) => n.toLowerCase() === name.toLowerCase()) === at,
  );
}

type Chapters = Awaited<ReturnType<Deps['questions']['chaptersOfBank']>>;

/** The chapter and topic a reply names, by the bank's own names (an unknown one is none). */
function placeIn(
  chapters: Chapters,
  place: { chapter: string | null; topic: string | null; difficulty: number },
) {
  const chapter = chapters.find((c) => c.name === place.chapter);
  const topic = chapter?.topics.find((t) => t.name === place.topic);
  return {
    chapterId: chapter?.id ?? null,
    topicId: topic?.id ?? null,
    difficulty: place.difficulty,
  };
}

/**
 * A suggested chapter, topic and difficulty from the bank's own names, and every system and
 * topic the question tests as the account's tags (M41: several per question, by meaning, the
 * account's existing tag names reused). A question counts as classified when it got a label.
 */
async function classify(deps: Deps, owner: Owner, rows: QuestionRow[], writer: AiProvider) {
  const bankId = rows[0]?.bank_id;
  if (!bankId) return emptyTally();
  const chapters = await deps.questions.chaptersOfBank(owner.ownerId, bankId);
  const names = chapters
    .map((c) => `${c.name}: ${c.topics.map((t) => t.name).join(', ')}`)
    .join('\n');
  const tagNames = async () =>
    (await deps.questions.accountTags(owner.ownerId)).map((tag) => tag.name);
  const tags = await tagNames();
  const run = await askAll(
    writer,
    rows,
    (part) => ({
      name: 'classify_questions',
      capability: 'classify',
      system: CLASSIFY_PROMPT,
      parts: [{ type: 'text', text: classifyText(part.map(asked), names, tags) }],
      schema: ClassifyReply,
    }),
    async (part, value) => {
      const labelled: QuestionRow[] = [];
      const known = await tagNames();
      for (const place of firstById(value.places)) {
        const row = named(part, place.id);
        if (!row) continue;
        await deps.questions.applyPlace(owner, row, placeIn(chapters, place));
        const labels = labelsOf(place.labels, known);
        await deps.questions.applyLabels(owner, row, labels);
        if (labels.length > 0) labelled.push(row);
      }
      return labelled;
    },
  );
  return { applicable: rows.length, ...run } satisfies Tally;
}

const comparable = (
  id: string,
  question: { stem: string; options: readonly { letter: string; text: string }[] },
) => ({
  id,
  stem: question.stem,
  options: question.options.map(({ letter, text }) => ({ letter, text })),
});

/** Pairs that ask the same thing in other words, listed for the owner (never merged). */
async function similarPairs(deps: Deps, owner: Owner, rows: QuestionRow[], writer: AiProvider) {
  const bankId = rows[0]?.bank_id;
  if (!bankId) return emptyTally();
  const ids = rows.map((row) => row.id);
  const candidates = await deps.questions.similarCandidates(owner.ownerId, bankId, ids);
  const run = await askAll(
    writer,
    candidates,
    (part) => ({
      name: 'same_questions',
      capability: 'duplicates',
      system: SAME_QUESTION_PROMPT,
      parts: [
        {
          type: 'text',
          text: pairsText(
            part.flatMap(({ a, b }, index) =>
              a && b ? [{ id: `q${index + 1}`, a: comparable('a', a), b: comparable('b', b) }] : [],
            ),
          ),
        },
      ],
      schema: SameQuestionReply,
    }),
    async (part, value) => {
      const judged = firstById(value.pairs).flatMap((p) => {
        const candidate = named(part, p.id);
        return candidate ? [{ candidate, same: p.same }] : [];
      });
      const same = judged.filter((j) => j.same).map((j) => j.candidate.pair);
      await deps.questions.saveSimilarPairs(owner, bankId, same);
      return judged.map((j) => j.candidate);
    },
  );
  return { applicable: candidates.length, ...run } satisfies Tally;
}

export interface EnrichSettings {
  /** The strong model: notes a student learns from. */
  writer: AiProvider;
  /** The light model: labels and same-question pairs, a closed choice each. */
  sorter: AiProvider;
  enhance: Enhancements;
  onStep?: OnStep;
}

/**
 * The chosen additions after the triage (DEC-34), on the saved questions: study notes, update
 * notes, labels and similar pairs. Each step runs only when the owner chose it, and says what it
 * did (M41); the first that stops says why, and what is done stays.
 */
export async function enrichQuestions(
  deps: Deps,
  owner: Owner,
  rows: readonly QuestionRow[],
  settings: EnrichSettings,
): Promise<AiFailure | null> {
  const { enhance, writer, sorter, onStep } = settings;
  const open = rows.filter((row) => isOpen(row) && !row.multi_select);
  const notes = await writeNotes(deps, owner, open, { writer, ...enhance });
  await reportStep(onStep, 'topic_review', enhance.topicReview ? notes.topics : 'off');
  await reportStep(onStep, 'explain_options', enhance.explainOptions ? notes.options : 'off');
  const steps = [
    ['update_notes', enhance.updateNotes, () => updateNotes(deps, owner, open, writer)],
    ['classify', enhance.classify, () => classify(deps, owner, open, sorter)],
    ['duplicates', enhance.duplicates, () => similarPairs(deps, owner, open, sorter)],
  ] as const;
  let failure = notes.topics.failure ?? notes.options.failure;
  for (const [id, chosen, run] of steps) {
    const tally = chosen ? await run() : 'off';
    await reportStep(onStep, id, tally);
    if (tally !== 'off') failure = failure ?? tally.failure;
  }
  return failure;
}
