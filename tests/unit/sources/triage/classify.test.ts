import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CLASSIFY_PROMPT,
  ClassifyReply,
  classEntries,
  classifyText,
} from '../../../../src/server/capabilities/sources/domain/triage/classify.js';

// M51 regression: the app knows only the structure of a classification, never its content. Any
// field's names pass through as the classifier wrote them, and no list of names is built in.

type Classes = { subject: string | null; category: string; subtopic: string | null }[];
const place = (classes: Classes) => {
  const [first] = ClassifyReply.parse({
    places: [{ id: 'q1', chapter: null, topic: null, difficulty: 2, classes }],
  }).places;
  if (!first) throw new Error('no place');
  return first;
};

describe('dynamic classification (M51)', () => {
  it.each([
    ['Civil Law', 'Torts', 'Negligence'],
    ['Structural Engineering', 'Beams', null],
    ['Accounting', 'Revenue recognition', 'Contracts with customers'],
    ['الفقه', 'العبادات', 'الصلاة'],
    ['Quantum Physics', 'Spin', null],
  ])('keeps names from any field: %s → %s → %s', (subject, category, subtopic) => {
    const entries = classEntries(place([{ subject, category, subtopic }]), []);
    expect(entries).toEqual([
      { name: subject, kind: 'system', parent: null },
      { name: category, kind: 'category', parent: subject },
      ...(subtopic ? [{ name: subtopic, kind: 'subtopic', parent: category }] : []),
    ]);
  });

  it('writes a name as the library already does, and refuses exam and year names', () => {
    const entries = classEntries(
      place([
        { subject: 'civil law', category: 'TORTS.', subtopic: null },
        { subject: null, category: 'Exam 2022', subtopic: null },
      ]),
      ['Civil Law', 'Torts'],
    );
    expect(entries).toEqual([
      { name: 'Civil Law', kind: 'system', parent: null },
      { name: 'Torts', kind: 'category', parent: 'Civil Law' },
    ]);
  });
});

describe('no built-in classification content (M51)', () => {
  it('shows an empty library as empty, and an existing one by level and parent', () => {
    expect(classifyText([], '', [])).toContain('(none yet');
    const known = [{ name: 'Beams', kind: 'category' as const, parents: ['Structures'] }];
    expect(classifyText([], '', known)).toContain('- Beams [main category] under Structures');
  });

  it('names no field of study in the prompt', () => {
    expect(CLASSIFY_PROMPT).not.toMatch(
      /cardio|endocrin|neurolog|nephro|pulmon|immunolog|medic|clinical|patient|anatomy/i,
    );
  });

  it('ships no built-in list of classification names', () => {
    const contracts = readdirSync(join(process.cwd(), 'src/contracts'));
    expect(contracts.filter((file) => /medical|categories|systems/i.test(file))).toEqual([]);
    const source = readFileSync(
      join(process.cwd(), 'src/server/capabilities/sources/domain/triage/classify.ts'),
      'utf8',
    );
    expect(source).not.toMatch(/Cardiology|Endocrinology|Gastroenterology/);
  });
});
