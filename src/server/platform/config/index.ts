import { z } from 'zod';
import { AppMode } from '../../../contracts/identity.js';

/** A blank line in .env (`NAME=`) means "not set", never an invalid value that stops the server. */
const unsetIfBlank = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const Env = z.object({
  QBANK_MODE: AppMode.default('local'),
  /** Unset in local mode: the bundled PGlite database under QBANK_DATA_DIR. */
  DATABASE_URL: z.string().min(1).optional(),
  QBANK_API_HOST: z.string().default('127.0.0.1'),
  QBANK_API_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  QBANK_COOKIE_SECURE: z.enum(['true', 'false']).optional(),
  QBANK_TRUST_PROXY: z.enum(['true', 'false']).default('false'),
  /** With QBANK_TRUST_PROXY: addresses, CIDR ranges, `loopback`, `container-networks`. */
  QBANK_TRUSTED_PROXIES: z.preprocess(unsetIfBlank, z.string().default('loopback')),
  /** `cloudflare`: behind Cloudflare Tunnel, its headers name the visitor and the scheme. */
  QBANK_PROXY_HEADERS: z.preprocess(unsetIfBlank, z.enum(['none', 'cloudflare']).default('none')),
  /** 'true': this computer pairs with the code too (QBank reached through a TCP tunnel). */
  QBANK_REQUIRE_PAIRING_CODE: z.enum(['true', 'false']).default('false'),
  /** Addresses or CIDR ranges that also count as this computer (Docker's network, M25). */
  QBANK_LOCAL_PEERS: z.string().default(''),
  QBANK_DEV_OUTBOX: z.enum(['true', 'false']).default('false'),
  QBANK_ALLOWED_ORIGINS: z.string().default(''),
  QBANK_SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(400).optional(),
  QBANK_LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'silent']).default('info'),
  QBANK_DATA_DIR: z.string().min(1).default('.data/app'),
  QBANK_MAX_UPLOAD_MB: z.coerce.number().int().min(1).max(2000).default(200),
  QBANK_MAX_PAGES: z.coerce.number().int().min(1).max(10000).default(1500),
  QBANK_WORKER: z.enum(['true', 'false']).default('true'),
  QBANK_ORIGINAL_RETENTION_DAYS: z.coerce.number().int().min(0).max(365).default(7),
  QBANK_AI_HOST_URL: z.url({ protocol: /^http$/ }).default('http://127.0.0.1:3790'),
  QBANK_AI_HOST_TOKEN: z.string().min(32).optional(),
  /** `single`: one AI host for the install. `per_account`: one per account (DEC-35). */
  QBANK_AI_HOSTS: z.enum(['single', 'per_account']).optional(),
  QBANK_AI_HOSTS_DIR: z.string().min(1).optional(),
  /** Node 24.10+ for the providers kit (scripts/setup-ai-host.sh installs it there). */
  QBANK_AI_HOST_NODE: z.string().min(1).default('/opt/node24/bin/node'),
  QBANK_AI_HOST_ENTRY: z.string().min(1).default('ai-host/src/main.ts'),
  QBANK_AI_HOSTS_MAX: z.coerce.number().int().min(1).max(1000).default(20),
  QBANK_AI_HOSTS_IDLE_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),
  /** How often each account's provider sign-ins are renewed while it is away (DEC-35). */
  QBANK_AI_HOSTS_REFRESH_HOURS: z.coerce.number().int().min(1).max(168).default(12),
  /** The built web app the API serves (`npm run build`); `none` leaves it to a dev server. */
  QBANK_WEB_DIR: z.string().min(1).default('dist/web'),
  /** The sample bank a new owner can import in one click (M28.1). */
  QBANK_SAMPLE_PDF: z.string().min(1).default('samples/sample-bank.pdf'),
  /** The release, passed by the launcher from package.json (`dev` when run another way). */
  QBANK_VERSION: z.string().min(1).default('dev'),
  /** The server's operator (DEC-40): the account with this e-mail; unset = no operator. */
  QBANK_OPERATOR_EMAIL: z.preprocess(
    unsetIfBlank,
    z.string().trim().toLowerCase().pipe(z.email()).optional(),
  ),
  /** The name every user sees as running this server ("Run by …"). */
  QBANK_OPERATOR_NAME: z.preprocess(unsetIfBlank, z.string().trim().min(1).max(80).optional()),
  /** The new experience (BE-15): off, opt_in (accounts that choose it) or on (the cutover). */
  QBANK_NEW_EXPERIENCE: z.enum(['off', 'opt_in', 'on']).default('opt_in'),
  /** 'true': an upload is imported only with the user's AI, by the pipeline (Q7, Z4). */
  QBANK_IMPORT_REQUIRES_AI: z.preprocess(unsetIfBlank, z.enum(['true', 'false']).optional()),
  /** The Python with the pinned Docling (document engine); unset keeps the page-reading lines. */
  QBANK_DOCLING_PYTHON: z.preprocess(unsetIfBlank, z.string().min(1).optional()),
  QBANK_DOCLING_SCRIPT: z.string().min(1).default('scripts/docling/convert.py'),
  /** Imports run at once, at most one per account (M31, B2). */
  QBANK_IMPORT_WORKERS: z.preprocess(
    unsetIfBlank,
    z.coerce.number().int().min(1).max(8).default(2),
  ),
  /** Google sign-in (M32, DEC-42): with both set, a server signs people in with Google only. */
  QBANK_GOOGLE_CLIENT_ID: z.preprocess(unsetIfBlank, z.string().min(1).optional()),
  QBANK_GOOGLE_CLIENT_SECRET: z.preprocess(unsetIfBlank, z.string().min(1).optional()),
  /** Google's endpoints; overridden only by tests, which run a fake Google. */
  QBANK_GOOGLE_AUTH_URL: z.url().default('https://accounts.google.com/o/oauth2/v2/auth'),
  QBANK_GOOGLE_TOKEN_URL: z.url().default('https://oauth2.googleapis.com/token'),
  /** Written by the backup service (compose.server.yaml); its operator sees the last run (M32). */
  QBANK_BACKUP_STATUS_FILE: z.preprocess(unsetIfBlank, z.string().min(1).optional()),
  /** Pinged every few minutes while the server runs; an uptime service alerts when it stops. */
  QBANK_HEARTBEAT_URL: z.preprocess(unsetIfBlank, z.url({ protocol: /^https$/ }).optional()),
  /** A2: the weekly model measurement uses the operator's AI only when this is 'on'. */
  QBANK_AI_MEASURE: z.preprocess(unsetIfBlank, z.enum(['on', 'off']).default('off')),
  /** Its own cap on requests per measurement. */
  QBANK_AI_MEASURE_MAX: z.preprocess(
    unsetIfBlank,
    z.coerce.number().int().min(1).max(200).default(30),
  ),
  /** A hard cap on every request sent to any AI by this server, counted in a ledger file (C). */
  QBANK_AI_DISPATCH_CAP: z.preprocess(unsetIfBlank, z.coerce.number().int().min(0).optional()),
  QBANK_AI_DISPATCH_LEDGER: z.preprocess(unsetIfBlank, z.string().min(1).optional()),
});

export interface AppConfig {
  /** `local`: one owner, paired browsers, no sign-up (DEC-31). `accounts`: hosted accounts. */
  mode: AppMode;
  databaseUrl: string;
  host: string;
  port: number;
  cookieSecure: boolean;
  /**
   * Proxies allowed to name the visitor (X-Forwarded-*): empty unless QBANK_TRUST_PROXY=true,
   * then QBANK_TRUSTED_PROXIES (default `loopback`: Vite dev, nginx on this computer).
   */
  trustedProxies: readonly string[];
  /** `cloudflare`: CF-Connecting-IP and CF-Visitor count when every hop is trusted. */
  proxyHeaders: 'none' | 'cloudflare';
  requirePairingCode: boolean;
  /**
   * Socket addresses that count as this computer besides loopback: Docker's network, where the
   * port is published to the host's loopback only (compose.yaml). Never a LAN range.
   */
  localPeers: readonly string[];
  /** Exposes GET /api/dev/outbox (local mail adapter). Local development and tests only. */
  devOutbox: boolean;
  /** Extra origins allowed to send mutating requests besides the request's own host. */
  allowedOrigins: readonly string[];
  sessionTtlDays: number;
  logLevel: z.infer<typeof Env>['QBANK_LOG_LEVEL'];
  imports: {
    /** Uploaded originals live here (BlobStore on local disk) until verified and deleted. */
    dataDir: string;
    maxUploadBytes: number;
    maxPages: number;
    /** Runs the import worker inside this process (off in tests, which drive it directly). */
    worker: boolean;
    /** Days an original stays after its import ends unless the user deletes it (DEC-13). */
    originalRetentionDays: number;
    /** Imports running at once across accounts, never two for one account (M31, B2). */
    workers: number;
    /** An upload names the user's AI and reads by the pipeline, or is refused (Q7, Z4). */
    requiresAi: boolean;
    /** The document engine (Docling): its Python and converter; null when not installed. */
    docling: { python: string; script: string } | null;
  };
  /** Which frontend accounts see by default during the move (BE-15). */
  newExperience: 'off' | 'opt_in' | 'on';
  /** Accounts mode only (DEC-40): who runs the server; both null on a local install. */
  operator: { email: string | null; name: string | null };
  /** Accounts mode with a Google client: Google is the only way in (DEC-42); null otherwise. */
  google: GoogleConfig | null;
  /** The backup service's status file, and the uptime ping (M32); null when not set. */
  backupStatusFile: string | null;
  heartbeatUrl: string | null;
  /** The scheduled measurement: off unless opted in, with its own request cap (A2). */
  measure: { enabled: boolean; maxRequests: number };
  /** A hard cap on requests to any AI, with the ledger that counts them; null when none (C). */
  aiDispatch: { cap: number; ledger: string } | null;
  /**
   * The AI host (ai-host/): the vendored T3 AI Providers Kit on a loopback port. Without a token
   * the providers screens report it as unavailable.
   */
  aiHost: { url: string; token: string | null };
  /** One AI host for the install, or one per account in its own folder (DEC-35). */
  aiHosts: AiHostsConfig;
  /** Served at `/` when it holds a build; null serves the API only. */
  webDir: string | null;
  /** The sample bank's PDF, imported by "Try a ready bank" (M28.1). */
  samplePdf: string;
  /** The release this install runs, for the support report. */
  version: string;
}

export interface GoogleConfig {
  clientId: string;
  clientSecret: string;
  authUrl: string;
  tokenUrl: string;
}

export interface AiHostsConfig {
  mode: 'single' | 'per_account';
  /** Each account's host lives in `<dir>/<accountId>/` (its kit home and its HOME). */
  dir: string;
  node: string;
  entry: string;
  /** Hosts running at once; an idle one is stopped to make room, else `ai_host_busy`. */
  max: number;
  idleMs: number;
  /** Every account's sign-ins are renewed this often, so a long absence never lapses them. */
  refreshMs: number;
  /** The only server variables a host (and the provider tools it starts) inherits. */
  inherited: Record<string, string>;
}

/** Enough to run a program and read text; never QBank's own settings or secrets. */
const HOST_INHERITS = ['PATH', 'LANG', 'LC_ALL', 'TZ', 'TMPDIR'] as const;

/** Accounts get their own hosts unless the install says `single` (the M22 roll-back switch). */
function aiHostsOf(parsed: z.infer<typeof Env>, env: NodeJS.ProcessEnv): AiHostsConfig {
  const inherited = HOST_INHERITS.flatMap((name) => {
    const value = env[name];
    return value === undefined ? [] : [[name, value] as const];
  });
  return {
    inherited: Object.fromEntries(inherited),
    mode: parsed.QBANK_AI_HOSTS ?? (parsed.QBANK_MODE === 'local' ? 'single' : 'per_account'),
    dir: parsed.QBANK_AI_HOSTS_DIR ?? `${parsed.QBANK_DATA_DIR}/ai-hosts`,
    node: parsed.QBANK_AI_HOST_NODE,
    entry: parsed.QBANK_AI_HOST_ENTRY,
    max: parsed.QBANK_AI_HOSTS_MAX,
    idleMs: parsed.QBANK_AI_HOSTS_IDLE_MINUTES * 60_000,
    refreshMs: parsed.QBANK_AI_HOSTS_REFRESH_HOURS * 3_600_000,
  };
}

/** A local install starts with nothing to set up: PGlite in its data directory. */
function databaseUrlOf(parsed: z.infer<typeof Env>): string {
  if (parsed.DATABASE_URL) return parsed.DATABASE_URL;
  if (parsed.QBANK_MODE === 'local') return `pglite:${parsed.QBANK_DATA_DIR}/db`;
  throw new Error('DATABASE_URL is required in accounts mode');
}

/** A local install has no operator: its one owner already is the whole audience. */
function operatorOf(parsed: z.infer<typeof Env>): AppConfig['operator'] {
  if (parsed.QBANK_MODE === 'local') return { email: null, name: null };
  return { email: parsed.QBANK_OPERATOR_EMAIL ?? null, name: parsed.QBANK_OPERATOR_NAME ?? null };
}

/** Google sign-in needs accounts mode and both halves of the client; half of it is a mistake. */
function googleOf(parsed: z.infer<typeof Env>): GoogleConfig | null {
  const id = parsed.QBANK_GOOGLE_CLIENT_ID;
  const secret = parsed.QBANK_GOOGLE_CLIENT_SECRET;
  if (parsed.QBANK_MODE === 'local' || (!id && !secret)) return null;
  if (!id || !secret)
    throw new Error('Set both QBANK_GOOGLE_CLIENT_ID and QBANK_GOOGLE_CLIENT_SECRET, or neither');
  const urls = { authUrl: parsed.QBANK_GOOGLE_AUTH_URL, tokenUrl: parsed.QBANK_GOOGLE_TOKEN_URL };
  return { clientId: id, clientSecret: secret, ...urls };
}

/** Local defaults: plain http on this computer or its network, and a paired browser stays paired. */
const LOCAL_DEFAULTS = { cookieSecure: 'false', sessionTtlDays: 400, requiresAi: 'false' } as const;
const ACCOUNTS_DEFAULTS = {
  cookieSecure: 'true',
  sessionTtlDays: 30,
  requiresAi: 'false',
} as const;

/** A comma-separated setting as its non-empty, trimmed entries. */
const listOf = (value: string) =>
  value
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

/** Where uploads go and how imports run; a server imports only with the user's AI (Q7). */
function importsOf(parsed: z.infer<typeof Env>): AppConfig['imports'] {
  const defaults = parsed.QBANK_MODE === 'local' ? LOCAL_DEFAULTS : ACCOUNTS_DEFAULTS;
  return {
    dataDir: parsed.QBANK_DATA_DIR,
    maxUploadBytes: parsed.QBANK_MAX_UPLOAD_MB * 1024 * 1024,
    maxPages: parsed.QBANK_MAX_PAGES,
    worker: parsed.QBANK_WORKER === 'true',
    originalRetentionDays: parsed.QBANK_ORIGINAL_RETENTION_DAYS,
    workers: parsed.QBANK_IMPORT_WORKERS,
    requiresAi: (parsed.QBANK_IMPORT_REQUIRES_AI ?? defaults.requiresAi) === 'true',
    docling: parsed.QBANK_DOCLING_PYTHON
      ? { python: parsed.QBANK_DOCLING_PYTHON, script: parsed.QBANK_DOCLING_SCRIPT }
      : null,
  };
}

/** A dispatch cap needs its ledger, so the count survives a restart (C). */
function aiDispatchOf(parsed: z.infer<typeof Env>): AppConfig['aiDispatch'] {
  const cap = parsed.QBANK_AI_DISPATCH_CAP;
  const ledger = parsed.QBANK_AI_DISPATCH_LEDGER;
  if (cap === undefined) return null;
  if (!ledger) throw new Error('QBANK_AI_DISPATCH_CAP needs QBANK_AI_DISPATCH_LEDGER');
  return { cap, ledger };
}

/** The only place that reads the process environment; fails fast on invalid values. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = Env.parse(env);
  const defaults = parsed.QBANK_MODE === 'local' ? LOCAL_DEFAULTS : ACCOUNTS_DEFAULTS;
  return {
    mode: parsed.QBANK_MODE,
    databaseUrl: databaseUrlOf(parsed),
    host: parsed.QBANK_API_HOST,
    port: parsed.QBANK_API_PORT,
    cookieSecure: (parsed.QBANK_COOKIE_SECURE ?? defaults.cookieSecure) === 'true',
    trustedProxies: listOf(parsed.QBANK_TRUST_PROXY === 'true' ? parsed.QBANK_TRUSTED_PROXIES : ''),
    proxyHeaders: parsed.QBANK_PROXY_HEADERS,
    requirePairingCode: parsed.QBANK_REQUIRE_PAIRING_CODE === 'true',
    localPeers: listOf(parsed.QBANK_LOCAL_PEERS),
    devOutbox: parsed.QBANK_DEV_OUTBOX === 'true',
    allowedOrigins: listOf(parsed.QBANK_ALLOWED_ORIGINS),
    sessionTtlDays: parsed.QBANK_SESSION_TTL_DAYS ?? defaults.sessionTtlDays,
    logLevel: parsed.QBANK_LOG_LEVEL,
    imports: importsOf(parsed),
    operator: operatorOf(parsed),
    newExperience: parsed.QBANK_NEW_EXPERIENCE,
    google: googleOf(parsed),
    backupStatusFile: parsed.QBANK_BACKUP_STATUS_FILE ?? null,
    heartbeatUrl: parsed.QBANK_HEARTBEAT_URL ?? null,
    measure: {
      enabled: parsed.QBANK_AI_MEASURE === 'on',
      maxRequests: parsed.QBANK_AI_MEASURE_MAX,
    },
    aiDispatch: aiDispatchOf(parsed),
    aiHost: { url: parsed.QBANK_AI_HOST_URL, token: parsed.QBANK_AI_HOST_TOKEN ?? null },
    aiHosts: aiHostsOf(parsed, env),
    webDir: parsed.QBANK_WEB_DIR === 'none' ? null : parsed.QBANK_WEB_DIR,
    samplePdf: parsed.QBANK_SAMPLE_PDF,
    version: parsed.QBANK_VERSION,
  };
}

const BenchAiEnv = z.object({
  QBANK_AI_HOST_URL: z.url({ protocol: /^http$/ }).default('http://127.0.0.1:3790'),
  QBANK_AI_HOST_TOKEN: z.string().min(32),
});

/**
 * The AI host for the extraction benchmark (`npm run bench:extraction -- … --ai=<instance>`):
 * the developer's own signed-in provider instance. Null when the host is not configured.
 */
export function loadBenchAiHost(env: NodeJS.ProcessEnv = process.env) {
  const parsed = BenchAiEnv.safeParse(env);
  return parsed.success
    ? { url: parsed.data.QBANK_AI_HOST_URL, token: parsed.data.QBANK_AI_HOST_TOKEN }
    : null;
}
