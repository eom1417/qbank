import { describe, expect, it } from 'vitest';
import type { CliLoginView, ProviderView } from '../../../src/contracts/providers.js';
import type { ShareView } from '../../../src/contracts/sharing.js';
import { DEFAULT_POLICIES } from '../../../src/contracts/sharing.js';
import { numberChoices } from '../../../src/web/capabilities/channels/policy-form.js';
import { attemptView, newestFirst } from '../../../src/web/capabilities/channels/results-order.js';
import { agentUsage, secretLink } from '../../../src/web/capabilities/channels/secret-use.js';
import { controlsOf } from '../../../src/web/capabilities/channels/share-controls.js';
import {
  knownExclusions,
  toggledChapter,
} from '../../../src/web/capabilities/portability/use-export-preview.js';
import { cliFailure, cliOf } from '../../../src/web/capabilities/providers/cli-login.js';
import { authWho, signsInHere } from '../../../src/web/capabilities/providers/provider-view.js';
import { isRemovable } from '../../../src/web/capabilities/providers/use-provider-tasks.js';
import { fieldInput } from '../../../src/web/capabilities/providers/use-sign-in.js';
import { noteOptionLines } from '../../../src/web/capabilities/review/use-topic-cards.js';

const ID = '3f1c2a4b-5d6e-4f70-8a91-b2c3d4e5f601';
const AT = '2026-12-01T09:00:00.000Z';

const share = (status: ShareView['status'], kind: ShareView['kind'] = 'agent'): ShareView => ({
  ...{ id: ID, bankId: ID, bankName: 'Cardio', kind, name: 'Daily', version: 1, status },
  ...{ policy: DEFAULT_POLICIES[kind], keyPrefix: 'qb_1', createdAt: AT, lastUsedAt: null },
  ...{ ready: 10, uses: 0 },
});

const provider = (patch: Partial<ProviderView> = {}): ProviderView => ({
  ...{ instanceId: 'codex', driver: 'codex', enabled: true, installed: true, version: null },
  ...{ status: 'ready', auth: { status: 'unauthenticated' }, models: [] },
  ...patch,
});

describe('share controls', () => {
  it('offers only what the lifecycle allows, and asks before every lasting step', () => {
    const live = controlsOf(share('active'), () => undefined);
    expect(live.map((c) => c.label)).toEqual([
      'sharing.pause',
      'sharing.renew.agent',
      'sharing.end',
      'sharing.delete',
    ]);
    expect(live.filter((c) => !c.confirm).map((c) => c.label)).toEqual(['sharing.pause']);
    const ended = controlsOf(share('ended', 'exam'), () => undefined).map((c) => c.label);
    expect(ended).toEqual(['sharing.archive', 'sharing.delete']);
  });
});

describe('share record and results', () => {
  it('puts the newest event first', () => {
    const events = [{ at: '2026-01-01T00:00:00Z' }, { at: '2026-03-01T00:00:00Z' }];
    expect(newestFirst(events)[0]?.at).toBe('2026-03-01T00:00:00Z');
  });

  it('scores a submitted attempt and leaves one in progress without a score', () => {
    const attempt = {
      ...{ id: ID, name: null, personId: null, version: 1, endedBy: null, startedAt: AT },
      ...{ submittedAt: null, correct: null, total: 10, percent: null, passed: null },
      status: 'active' as const,
    };
    expect(attemptView(attempt)).toMatchObject({ done: false, score: null, percent: '—', at: AT });
    const done = { ...attempt, status: 'submitted' as const, correct: 7, percent: 70 };
    expect(attemptView({ ...done, submittedAt: '2026-12-02T00:00:00.000Z' })).toMatchObject({
      score: '7/10',
      percent: '70%',
      at: '2026-12-02T00:00:00.000Z',
    });
  });

  it('keeps the current numeric value among the choices and names "none"', () => {
    expect(numberChoices([1, 2, null], 5, 'No limit')).toEqual({
      choices: [
        { value: '5', label: '5' },
        { value: '1', label: '1' },
        { value: '2', label: '2' },
        { value: 'none', label: 'No limit' },
      ],
      selected: '5',
    });
    expect(numberChoices([1], null, 'None').selected).toBe('none');
  });
});

describe('a new secret', () => {
  it('is a full link for people, and a key with its usage for a program', () => {
    const made = { share: share('active', 'exam'), secret: 's', link: '/t/abc' };
    expect(secretLink(made, 'https://q.test')).toBe('https://q.test/t/abc');
    expect(secretLink({ ...made, link: null }, 'https://q.test')).toBeNull();
    const use = agentUsage('https://q.test', 'KEY');
    expect(use.curl).toContain('Authorization: Bearer KEY');
    expect(use.mcp).toBe('https://q.test/api/channel/v1/mcp');
  });
});

describe('export choice', () => {
  it('names only the exclusions it knows, never guessing the rest', () => {
    expect(knownExclusions(['original_files', 'something_new'])).toEqual(['original_files']);
  });

  it('adds and removes a chapter', () => {
    expect(toggledChapter([], 'a')).toEqual(['a']);
    expect(toggledChapter(['a', 'b'], 'a')).toEqual(['b']);
  });
});

describe('providers', () => {
  it('signs Claude, and Codex in its own-CLI mode, in through the CLI', () => {
    expect(cliOf(provider({ driver: 'claudeAgent' }), undefined)).toBe('claude');
    expect(cliOf(provider(), undefined)).toBe('codex');
    const managed = { driver: 'codex', config: { setupMode: 'managed' } };
    expect(cliOf(provider(), managed)).toBeNull();
    expect(cliOf(provider({ driver: 'gemini' }), undefined)).toBeNull();
    expect(signsInHere(provider(), undefined)).toBe(true);
    expect(signsInHere(provider({ auth: { status: 'authenticated' } }), undefined)).toBe(false);
  });

  it('says why a CLI sign-in ended, in QBank words where it can', () => {
    const login = { id: 'x', status: 'failed', message: 'cancelled' } as unknown as CliLoginView;
    expect(cliFailure(login)).toEqual({ key: 'cliLogin.cancelled' });
    expect(cliFailure({ ...login, status: 'expired' })).toEqual({ key: 'cliLogin.expired' });
    expect(cliFailure({ ...login, message: 'boom' })).toEqual({ text: 'boom' });
    expect(cliFailure({ ...login, message: null })).toEqual({ key: 'cliLogin.failed' });
  });

  it('shows who is signed in, types secrets hidden, and keeps the built-in instance', () => {
    const auth = { status: 'authenticated' as const, label: 'Plus', email: 'a@example.test' };
    expect(authWho(provider({ auth }))).toBe('Plus · a@example.test');
    expect(authWho(provider())).toBe('');
    expect(fieldInput({ label: 'Key', secret: true }).type).toBe('password');
    expect(fieldInput({ label: 'Account' }).type).toBe('text');
    expect(isRemovable(provider(), { driver: 'codex' })).toBe(false);
    expect(isRemovable(provider({ instanceId: 'codex-1' }), { driver: 'codex' })).toBe(true);
    expect(isRemovable(provider({ instanceId: 'codex-1' }), undefined)).toBe(false);
  });
});

describe('topic notes', () => {
  it('reads each option as its letter and why', () => {
    const note = { options: [{ letter: 'A', why: 'too early' }] };
    expect(noteOptionLines(note as Parameters<typeof noteOptionLines>[0])).toEqual([
      'A: too early',
    ]);
  });
});
