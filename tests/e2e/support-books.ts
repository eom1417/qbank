import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, test } from '@playwright/test';
import { createBank, importPdf, type Bank } from './support-api.js';
import type { Page } from '@playwright/test';

// A synthetic book printed like the sample bank (answer and explanation under each question),
// so the rules alone make every question ready: as many distinct questions as a test needs.

const LETTERS = ['A', 'B', 'C', 'D'];

/** The printed key of synthetic question n (1-based): A, B, C, D in turn. */
export const keyOf = (n: number) => LETTERS[(n - 1) % LETTERS.length] ?? 'A';

function questionHtml(n: number, topic: string) {
  const options = LETTERS.map((l) => `<p>${l}. ${topic} choice ${l} for item ${n}</p>`).join('');
  return `<div class="q"><p>${n}. Which ${topic} finding is listed as item number ${n}?</p>${options}
    <p>Answer: ${keyOf(n)}</p><p>Explanation: Item ${n} of the ${topic} set is ${keyOf(n)}.</p></div>`;
}

function bookHtml(count: number, topic: string) {
  const style = `@page{size:A4;margin:20mm 18mm}body{font-family:'Liberation Serif',serif;
    font-size:11pt}p{margin:0 0 4pt}.q{margin-top:12pt;break-inside:avoid}`;
  const items = Array.from({ length: count }, (_, i) => questionHtml(i + 1, topic)).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${style}</style>
    </head><body><h1>Synthetic ${topic} bank</h1>${items}</body></html>`;
}

/** Prints the synthetic books once for the spec file; the getter gives the path of each. */
export function useSyntheticBooks(books: Record<string, { count: number; topic: string }>) {
  const dir = mkdtempSync(join(tmpdir(), 'qbank-books-'));
  const paths: Record<string, string> = {};
  test.beforeAll(async () => {
    const browser = await chromium.launch();
    const page = await browser.newPage();
    for (const [name, book] of Object.entries(books)) {
      await page.setContent(bookHtml(book.count, book.topic));
      paths[name] = join(dir, `${name}.pdf`);
      await page.pdf({ path: paths[name], format: 'A4', preferCSSPageSize: true });
    }
    await browser.close();
  });
  test.afterAll(() => rmSync(dir, { recursive: true, force: true }));
  return (name: string) => {
    const path = paths[name];
    if (!path) throw new Error(`book ${name} not printed`);
    return path;
  };
}

/** A new bank holding one synthetic book, every question ready. */
export async function bookBank(page: Page, name: string, file: string): Promise<Bank> {
  const bank = await createBank(page, name);
  await importPdf(page, bank.id, file);
  return bank;
}
