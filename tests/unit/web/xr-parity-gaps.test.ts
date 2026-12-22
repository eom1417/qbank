import { describe, expect, it } from 'vitest';
import type { HealthResponse } from '../../../src/contracts/health.js';
import { importOutcome } from '../../../src/web/capabilities/help/import-outcome.js';
import { feedbackSendError } from '../../../src/web/capabilities/help/feedback-note.js';
import { healthLines } from '../../../src/web/capabilities/health/health-lines.js';
import { pairingLink } from '../../../src/web/capabilities/identity/pairing-link.js';

const t = (key: string) => `<${key}>`;
const when = (iso: string) => `at ${iso}`;

const healthy: HealthResponse = {
  aiHost: 'reachable',
  aiReady: 2,
  diskFreeBytes: 5 * 1024 * 1024 * 1024,
  backups: true,
  lastBackupAt: '2026-12-21T10:00:00.000Z',
  lastFailedImport: null,
  logFile: null,
  problems: [],
};

describe('ended imports are announced honestly (FR-22-003)', () => {
  it('never says done when an import was partial, failed or held', () => {
    expect(importOutcome('partial_failure')).toBe('partial');
    expect(importOutcome('failed')).toBe('failed');
    expect(importOutcome('needs_review')).toBe('review');
    expect(importOutcome('completed')).toBe('done');
  });
});

describe('the install health, one line per part (M17.3)', () => {
  it('lists every part an install has, each fine', () => {
    const lines = healthLines(healthy, t, when);
    expect(lines.map((l) => l.key)).toEqual(['ai', 'disk', 'backup', 'imports']);
    expect(lines.every((l) => l.ok)).toBe(true);
    expect(lines[0]?.detail).toBe('2 <health.ai.ready>');
    expect(lines[1]?.detail).toBe('5.0 GB <health.disk.free>');
    expect(lines[2]?.detail).toBe('at 2026-12-21T10:00:00.000Z');
  });

  it('marks the parts that need attention and leaves out what the install lacks', () => {
    const lines = healthLines(
      {
        ...healthy,
        aiHost: 'unreachable',
        diskFreeBytes: null,
        lastBackupAt: null,
        lastFailedImport: { fileName: 'book.pdf', stage: 'partial_failure', at: null },
        problems: ['backup_old'],
      },
      t,
      when,
    );
    expect(lines.map((l) => [l.key, l.ok])).toEqual([
      ['ai', false],
      ['backup', false],
      ['imports', false],
    ]);
    expect(lines[1]?.detail).toBe('<health.never>');
    expect(lines[2]?.detail).toBe('<health.imports.partial> book.pdf');
  });
});

describe('the link for another device (DEC-31)', () => {
  const pairing = { code: 'ABC123', lanOrigin: null };

  it('uses the address this browser already uses when it is not this computer', () => {
    const here = { hostname: 'qbank.home', origin: 'http://qbank.home:3000' };
    expect(pairingLink(here, pairing)).toEqual({
      link: 'http://qbank.home:3000/#pair=ABC123',
      reachable: true,
    });
  });

  it('uses the network address from this computer, and says when there is none', () => {
    const here = { hostname: 'localhost', origin: 'http://localhost:3000' };
    expect(pairingLink(here, { ...pairing, lanOrigin: 'http://192.168.1.5:3000' })).toEqual({
      link: 'http://192.168.1.5:3000/#pair=ABC123',
      reachable: true,
    });
    expect(pairingLink(here, pairing).reachable).toBe(false);
  });
});

describe('feedback errors', () => {
  it('words the rate limit for feedback, and keeps every other error', () => {
    expect(feedbackSendError('error.too_many_attempts')).toBe('feedback.toOperator.tooMany');
    expect(feedbackSendError('error.network')).toBe('error.network');
  });
});
