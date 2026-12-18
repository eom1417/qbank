import { chmod, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { afterEach, beforeEach } from 'vitest';

/** A `tesseract` of the test's own, found first on the PATH while each test of the file runs. */
export function useFakeTesseract() {
  const path = process.env.PATH;
  const world = { dir: '', log: '' };
  beforeEach(async () => {
    world.dir = await mkdtemp(join(tmpdir(), 'qbank-ocr-'));
    world.log = join(world.dir, 'log');
    process.env.PATH = `${world.dir}${delimiter}${path ?? ''}`;
  });
  afterEach(async () => {
    process.env.PATH = path;
    await rm(world.dir, { recursive: true, force: true });
  });
  const script = async (body: string) => {
    const file = join(world.dir, 'tesseract');
    await writeFile(file, `#!/bin/bash\n${body}\n`);
    await chmod(file, 0o755);
  };
  return { world, script };
}
