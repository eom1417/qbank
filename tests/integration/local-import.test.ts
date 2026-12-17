import { describe, expect, it } from 'vitest';
import { pairedBrowser } from '../support/client.js';
import { runImports, uploadFile, useImportSuite } from '../support/imports.js';

// A2 regression: a worker's fenced writes run in one short transaction. The bundled database of
// a local install (PGlite) has one connection, so any query of a fenced write that left the
// transaction (the library's tags and chapters) waited for it forever, and the import hung.

const { app, fixtures } = useImportSuite({ local: true, pglite: true });

describe('an import on a local install (PGlite)', () => {
  it('runs to the end, its questions saved', { timeout: 120_000 }, async () => {
    const { browser } = await pairedBrowser(app());
    const bankId = (await browser.post('/api/banks', { name: 'Local' })).json().id as string;
    const started = await uploadFile(app(), browser.cookie(), bankId, fixtures().english);
    expect(started.statusCode).toBe(201);
    const drained = await Promise.race([
      runImports(app()).then(() => 'done'),
      new Promise((resolve) => setTimeout(() => resolve('hung'), 60_000)),
    ]);
    expect(drained).toBe('done');
    const report = (await browser.get(`/api/imports/${started.json().id}`)).json();
    expect(report.questionsFound).toBeGreaterThan(0);
  });
});
