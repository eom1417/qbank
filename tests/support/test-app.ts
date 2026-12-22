import { existsSync, readFileSync } from 'node:fs';
import { sql } from 'kysely';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll } from 'vitest';
import { buildApp } from '../../src/server/app.js';
import type { SendPush, VapidKeys } from '../../src/server/capabilities/reminders/index.js';
import { migrateToLatest } from '../../src/server/migrator.js';
import type { Clock } from '../../src/server/platform/clock.js';
import type { AiHostsConfig, GoogleConfig } from '../../src/server/platform/config/index.js';
import { createDb, type Db } from '../../src/server/platform/db/index.js';

export const ORIGIN = 'http://qbank.test';

export function testDatabaseUrl(): string {
  const fromEnv = process.env['TEST_DATABASE_URL'];
  if (fromEnv) return fromEnv;
  const file = existsSync('.env.local') ? readFileSync('.env.local', 'utf8') : '';
  const match = /^TEST_DATABASE_URL=(.+)$/m.exec(file);
  if (!match?.[1]) throw new Error('TEST_DATABASE_URL is not set (env or .env.local)');
  return match[1].trim();
}

interface TestApp {
  app: FastifyInstance;
  db: Db;
  close(): Promise<void>;
}

/** A real app on the dedicated test database, migrated and emptied before each suite. */
/** No AI host unless a suite starts one (tests/support/ai-host.ts). */
const NO_AI_HOST = { url: 'http://127.0.0.1:9', token: null };
/** Accounts mode sharing one (fake) host, as before DEC-35: every test that does not opt in. */
const SINGLE_AI_HOST: AiHostsConfig = {
  mode: 'single',
  dir: '',
  node: process.execPath,
  entry: '',
  max: 1,
  idleMs: 60_000,
  refreshMs: 3_600_000,
  inherited: {},
};

/** The pairing code of a local-mode test app (fixed, not a secret). */
export const TEST_PAIRING_TOKEN = 'test-pairing-code-not-a-secret-0001';

export interface TestAppOptions {
  clock?: Clock;
  /** Local mode (DEC-31) instead of accounts mode. */
  local?: boolean;
  /** The bundled database in memory (PGlite, one connection) instead of the test server. */
  pglite?: boolean;
  /**
   * Uploads imported only with the user's AI (`imports.requiresAi`, Q7). Off in tests unless a
   * suite asserts the refusal, so the rule-reader suites keep their accounts-mode checks.
   */
  importRequiresAi?: boolean;
  /** Local mode that pairs this computer only with the code too. */
  requirePairingCode?: boolean;
  /** Extra socket addresses that count as this computer (Docker, M25). */
  localPeers?: string[];
  /** A built web app for the API to serve. */
  webDir?: string;
  aiHost?: () => { url: string; token: string | null };
  /** One AI host per account (DEC-35) instead of the single fake one. */
  aiHosts?: AiHostsConfig;
  /** The declared operator (DEC-40); defaults to OPERATOR_EMAIL in accounts mode. */
  operator?: { email: string | null; name: string | null };
  /** Google-only sign-in against a fake Google (M32, DEC-42). */
  google?: GoogleConfig;
  /** The backup service's status file, read by the operator's console (M32). */
  backupStatusFile?: string;
  /** Proxies whose forwarded headers count, and which edge headers they carry. */
  proxy?: { trusted: string[]; headers: 'none' | 'cloudflare' };
  /** The weekly model measurement opted in (A2); off like a default install. */
  measure?: boolean;
  /** Origins besides ORIGIN (the public https address behind a proxy). */
  extraOrigins?: string[];
  /** Web Push reminders on, with the sends recorded instead of made (M44). */
  push?: { vapid: VapidKeys; send: SendPush };
  /** The new experience's switch (BE-15); opt-in like a default install. */
  newExperience?: 'off' | 'opt_in' | 'on';
}

/** The e-mail the test server declares as its operator unless a suite says otherwise (M31). */
export const OPERATOR_EMAIL = 'operator@example.com';

/** What /api/meta says on a local install: no operator, and browsers pair (DEC-31, DEC-40). */
export const LOCAL_META = {
  mode: 'local',
  operatorName: null,
  signIn: 'pairing',
  newExperience: 'opt_in',
} as const;

/** What only a server has (M31, M32): its operator, Google sign-in and backup status. */
function serverParts(options: TestAppOptions) {
  const operator = options.local
    ? { email: null, name: null }
    : { email: OPERATOR_EMAIL, name: 'Test Operator' };
  return {
    operator: options.operator ?? operator,
    newExperience: options.newExperience ?? ('opt_in' as const),
    google: options.google ?? null,
    backupStatusFile: options.backupStatusFile ?? null,
    heartbeatUrl: null,
    measure: { enabled: options.measure ?? false, maxRequests: 30 },
    aiDispatch: null,
  };
}

/** Who may reach the app: its origins and the proxies in front of it (none unless a suite says). */
function networkParts(options: TestAppOptions) {
  return {
    allowedOrigins: [ORIGIN, ...(options.extraOrigins ?? [])],
    trustedProxies: options.proxy?.trusted ?? [],
    proxyHeaders: options.proxy?.headers ?? ('none' as const),
  };
}

/** The app's configuration for a test suite: accounts mode unless `local`, no AI host. */
function testConfig(options: TestAppOptions) {
  return {
    mode: options.local ? ('local' as const) : ('accounts' as const),
    databaseUrl: '',
    host: '127.0.0.1',
    port: 0,
    cookieSecure: false,
    requirePairingCode: options.requirePairingCode ?? false,
    localPeers: options.localPeers ?? [],
    devOutbox: true,
    ...networkParts(options),
    sessionTtlDays: 30,
    logLevel: 'silent' as const,
    imports: {
      dataDir: `.data/test-app/${process.pid}`,
      maxUploadBytes: 20 * 1024 * 1024,
      maxPages: 1500,
      // Tests run the import worker themselves (tests/support/imports.ts).
      worker: false,
      originalRetentionDays: 7,
      workers: 2,
      requiresAi: options.importRequiresAi ?? false,
      // QBANK_TEST_DOCLING_PYTHON runs the same suites with the document engine on.
      docling: process.env['QBANK_TEST_DOCLING_PYTHON']
        ? { python: process.env['QBANK_TEST_DOCLING_PYTHON'], script: 'scripts/docling/convert.py' }
        : null,
    },
    ...serverParts(options),
    aiHost: options.aiHost?.() ?? NO_AI_HOST,
    aiHosts: options.aiHosts ?? SINGLE_AI_HOST,
    webDir: options.webDir ?? null,
    samplePdf: 'samples/sample-bank.pdf',
    version: 'test',
  };
}

async function startTestApp(options: TestAppOptions = {}): Promise<TestApp> {
  const clock = options.clock ?? { now: () => new Date() };
  const db = createDb(options.pglite ? 'pglite:' : testDatabaseUrl());
  await migrateToLatest(db);
  // Test database only (TEST_DATABASE_URL); every owned table cascades from account.
  if (!options.pglite) await sql`truncate table account cascade`.execute(db);
  const config = testConfig(options);
  const pairingToken = options.local ? TEST_PAIRING_TOKEN : null;
  // No test reaches the web: a source link "opens" unless its URL says it is dead.
  const checkLink = (url: string) => Promise.resolve(!url.includes('dead'));
  const push = options.push ? { vapid: options.push.vapid, sendPush: options.push.send } : {};
  const app = buildApp({ config, db, clock, pairingToken, checkLink, ...push });
  await app.ready();
  const close = async () => {
    await app.close();
    await db.destroy();
  };
  return { app, db, close };
}

/** Starts one test app for the current suite file; call the returned getter inside tests. */
export function useTestApp(options: TestAppOptions = {}) {
  let current: TestApp | undefined;
  beforeAll(async () => {
    current = await startTestApp(options);
  });
  afterAll(() => current?.close());
  const started = () => {
    if (!current) throw new Error('test app not started');
    return current;
  };
  /** The test database itself, for checks the API must never expose (e.g. sealed keys). */
  const db = (): Db => started().db;
  return Object.assign((): FastifyInstance => started().app, { db });
}

/**
 * A local-mode app on a clock the test moves (backups, schedules), and its data folder.
 * `clock.advance(ms)` moves time on; `clock.now()` is the time the app sees.
 */
export function useLocalAppOnClock(start: Date) {
  let now = start;
  const clock = {
    now: () => now,
    advance: (ms: number) => void (now = new Date(now.getTime() + ms)),
    set: (date: Date) => void (now = date),
  };
  return {
    app: useTestApp({ local: true, clock }),
    clock,
    dataDir: `.data/test-app/${process.pid}`,
  };
}
