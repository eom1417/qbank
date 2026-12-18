import { describe, expect, it } from 'vitest';
import { ownerWithBank } from '../support/client.js';
import { runImports, uploadFile, useImportSuite } from '../support/imports.js';

// M50: the report says what the file holds now, counted from its saved questions; an AI step
// that finished is no proof that the questions are whole, answered or ready.

const { app, fixtures } = useImportSuite();

describe('an import report counts what the file holds (M50)', () => {
  it('says the book was read, and how many are ready, held and why', async () => {
    const { owner, bankId } = await ownerWithBank(app());
    const started = await uploadFile(app(), owner.cookie(), bankId, fixtures().keys);
    expect(started.json().outcome).toBeNull();
    await runImports(app());
    const report = (await owner.get(`/api/imports/${started.json().id}`)).json();
    expect(report.outcome).toEqual({
      operation: 'import',
      retried: false,
      questions: 7,
      ready: 5,
      held: 2,
      excluded: 0,
      setAside: 0,
      notFoundAgain: 0,
      withSourceAnswer: 5,
      withExplanation: expect.any(Number),
      withPictures: 0,
      aiChanged: 0,
      heldReasons: [
        { reason: 'explanation_conflict', count: 1 },
        { reason: 'no_answer', count: 1 },
      ],
    });
    expect(report.outcome.withExplanation).toBeGreaterThan(0);
  });

  it('is not shown to another account', async () => {
    const { owner, bankId } = await ownerWithBank(app());
    const started = await uploadFile(app(), owner.cookie(), bankId, fixtures().keys);
    await runImports(app());
    const other = await ownerWithBank(app());
    const reply = await other.owner.get(`/api/imports/${started.json().id}`);
    expect(reply.statusCode).toBe(404);
  });
});
