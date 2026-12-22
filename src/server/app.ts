import cookie from '@fastify/cookie';
import Fastify, { type FastifyInstance } from 'fastify';
import {
  createIdentity,
  type IdentityModule,
  type RequireActor,
} from './capabilities/identity/index.js';
import { createBackups, type Backups } from './capabilities/backup/index.js';
import { createChannels } from './capabilities/channels/index.js';
import { registerHealth } from './capabilities/health/index.js';
import { createPortability } from './capabilities/portability/index.js';
import { createLibrary } from './capabilities/library/index.js';
import { createOperator, createOperatorAlert } from './capabilities/operator/index.js';
import { createProviders, ledgerBudget } from './capabilities/providers/index.js';
import { createQuestions } from './capabilities/questions/index.js';
import { createSources } from './capabilities/sources/index.js';
import { createStudy } from './capabilities/study/index.js';
import { createReminders, type SendPush, type VapidKeys } from './capabilities/reminders/index.js';
import type { ImportAi } from './capabilities/providers/index.js';
import type { Clock } from './platform/clock.js';
import { createAiHosts } from './platform/ai-host/index.js';
import type { AppConfig } from './platform/config/index.js';
import type { Db } from './platform/db/index.js';
import { handleError } from './platform/http/error-handler.js';
import { requestForLog, type RotatingLog } from './platform/logging/rotating-file.js';
import { createOriginGuard } from './platform/http/origin-guard.js';
import { registerWebApp } from './platform/http/web-app.js';
import { createProxyTrust, registerCloudflareEdge } from './platform/http/trusted-proxy.js';
import { newId } from './platform/ids.js';
import { createDiskBlobStore } from './platform/storage/blob-store.js';
import { createOutboxMailer, registerOutboxRoute } from './platform/mail/index.js';

export interface AppDeps {
  config: AppConfig;
  db: Db;
  clock: Clock;
  /** Local mode: the install's pairing code (identity `loadPairingToken`). Null in accounts mode. */
  pairingToken: string | null;
  /** The log file of a local install (M17.3); stdout only when absent. */
  log?: RotatingLog;
  /** Whether a study note's source link opens; the real web when absent (tests replace it). */
  checkLink?: (url: string) => Promise<boolean>;
  /** The Web Push identity (reminders `loadVapidKeys`); reminders are off when absent (M44). */
  vapid?: VapidKeys;
  /** Tests replace the push send. */
  sendPush?: SendPush;
}

type ContentDeps = Omit<AppDeps, 'pairingToken'>;

/** The library and the questions in it; each capability gets the others' public interfaces. */
function registerLibrary(
  app: FastifyInstance,
  { config, db, clock }: ContentDeps,
  requireActor: RequireActor,
) {
  const library = createLibrary({ db, clock, requireActor });
  library.register(app);
  const blobs = createDiskBlobStore(config.imports.dataDir);
  // The library ports run on the same handle as the questions: inside a fenced
  // transaction a query on the main handle would wait on it (one PGlite connection).
  const questionsOn = (on: Db) => {
    const shelf = on === db ? library : createLibrary({ db: on, clock, requireActor });
    return createQuestions({
      db: on,
      clock,
      requireActor,
      chaptersOf: shelf.chaptersOf,
      tagsOf: shelf.tagsOf,
      ensureTags: shelf.ensureTags,
      ensureClassification: shelf.ensureClassification,
      ownsBank: shelf.ownsBank,
      deleteBlob: (key) => blobs.remove(key),
    });
  };
  const questions = questionsOn(db);
  questions.register(app);
  return { library, blobs, questions, questionsOn };
}

/** The weekly model measurement (Q15): with the operator's AI, alerting the operator's inbox. */
function measureSettings({ config, db, clock }: ContentDeps, identity: IdentityModule) {
  const alert = createOperatorAlert({ db, clock, newId, version: config.version });
  return {
    maxRequests: config.measure.maxRequests,
    operatorId: identity.operatorId,
    alert: async (message: string) => {
      const operatorId = await identity.operatorId();
      if (operatorId) await alert(operatorId, message);
    },
  };
}

/** The users' AI hosts, every dispatch counted against the server's cap when one is set (A2). */
function registerProviders(
  app: FastifyInstance,
  { config, clock }: ContentDeps,
  requireActor: IdentityModule['requireActor'],
) {
  const aiHosts = createAiHosts(config.aiHost, config.aiHosts);
  app.addHook('onClose', aiHosts.close);
  const dispatch = config.aiDispatch;
  const providers = createProviders({
    aiHosts,
    requireActor,
    mode: config.mode,
    ...(dispatch
      ? { dispatchBudget: ledgerBudget(dispatch.ledger, dispatch.cap, () => clock.now()) }
      : {}),
  });
  providers.register(app);
  return { aiHosts, providers };
}

/** Imports through the user's AI (the providers kit), and the worker that runs them. */
function registerImports(
  app: FastifyInstance,
  deps: ContentDeps,
  identity: IdentityModule,
  parts: ReturnType<typeof registerLibrary>,
) {
  const { requireActor } = identity;
  const { config, db, clock } = deps;
  const { aiHosts, providers } = registerProviders(app, deps, requireActor);
  const sources = createSources({
    log: app.log,
    workers: config.imports.workers,
    db,
    clock,
    blobs: parts.blobs,
    questions: parts.questions,
    questionsOn: parts.questionsOn,
    ownsBank: parts.library.ownsBank,
    ai: providers.importAi,
    requireActor,
    maxUploadBytes: config.imports.maxUploadBytes,
    maxPages: config.imports.maxPages,
    samplePdf: config.samplePdf,
    originalRetentionDays: config.imports.originalRetentionDays,
    requiresAi: config.imports.requiresAi,
    ...(config.imports.docling ? { docling: config.imports.docling } : {}),
    ...(deps.checkLink ? { checkLink: deps.checkLink } : {}),
    mode: config.mode,
    aiConsentOf: identity.aiConsentOf,
    ...(config.mode === 'accounts' && config.measure.enabled
      ? { measure: measureSettings(deps, identity) }
      : {}),
  });
  sources.register(app);
  app.decorate('measurement', { runDue: sources.measureDue });
  if (config.imports.worker) {
    sources.worker.start();
    app.addHook('onClose', async () => sources.worker.stop());
  }
  app.decorate('importWorker', sources.worker);
  return { providers, sources, aiConfigured: aiHosts.configured };
}

/** Who runs this server, for the push services: the operator, else the project's page. */
const pushSubjectOf = (config: AppConfig) =>
  config.operator.email ? `mailto:${config.operator.email}` : 'https://github.com/eom1417/qbank';

type BankNameOf = (ownerId: string, bankId: string) => Promise<string | null>;

/** Study (M9–M13), with the libraries others invited the account to (M43). */
function registerStudy(
  app: FastifyInstance,
  deps: ContentDeps,
  identity: IdentityModule,
  from: { parts: ReturnType<typeof registerLibrary>; bankNameOf: BankNameOf; ai: ImportAi },
) {
  const { library, questions, blobs } = from.parts;
  const study = createStudy({
    db: deps.db,
    clock: deps.clock,
    requireActor: identity.requireActor,
    questions,
    ownsBank: library.ownsBank,
    bankIdsOf: library.bankIdsOf,
    bankNameOf: from.bankNameOf,
    contactsOf: identity.contactsOf,
    pathOf: blobs.pathOf,
    ai: from.ai,
  });
  study.register(app);
  const reminders = createReminders({
    db: deps.db,
    clock: deps.clock,
    requireActor: identity.requireActor,
    answeredBetween: study.answeredBetween,
    ownsBank: library.ownsBank,
    vapid: deps.vapid ?? null,
    subject: pushSubjectOf(deps.config),
    ...(deps.sendPush ? { send: deps.sendPush } : {}),
  });
  reminders.register(app);
  app.decorate('reminders', { remindDue: reminders.remindDue });
  return study;
}

/** Study, then export, restore and deletion across everything (M9–M13). */
function registerContent(app: FastifyInstance, deps: ContentDeps, identity: IdentityModule) {
  const parts = registerLibrary(app, deps, identity.requireActor);
  const imports = registerImports(app, deps, identity, parts);
  const { providers, sources } = imports;
  const { library, questions, blobs } = parts;
  const bankNameOf = async (ownerId: string, bankId: string) =>
    (await library.findBank(ownerId, bankId))?.name ?? null;
  const study = registerStudy(app, deps, identity, { parts, bankNameOf, ai: providers.importAi });
  const channels = createChannels({
    db: deps.db,
    clock: deps.clock,
    newId,
    requireActor: identity.requireActor,
    questions,
    ownsBank: library.ownsBank,
    bankNameOf,
    pathOf: blobs.pathOf,
    linksEnabled: deps.config.mode !== 'local',
  });
  channels.register(app);
  app.decorate('sharing', { purge: channels.purge });
  createPortability(
    {
      library,
      sources,
      questions,
      study,
      blobs,
      forgetAi: providers.forgetAccount,
      deleteAccount: identity.deleteAccount,
      clock: deps.clock,
      maxUploadBytes: deps.config.imports.maxUploadBytes,
      mode: deps.config.mode,
      version: deps.config.version,
    },
    identity.requireActor,
  ).register(app);
  return { providers, sources, aiConfigured: imports.aiConfigured };
}

/** Composition root: wires platform owners and capabilities into one Fastify instance. */
export function buildApp(deps: AppDeps): FastifyInstance {
  const { config, db, clock, pairingToken } = deps;
  const trust = createProxyTrust(config.trustedProxies);
  const app = Fastify({
    logger: {
      level: config.logLevel,
      redact: ['req.headers.cookie', 'req.headers.authorization'],
      serializers: { req: requestForLog },
      ...(deps.log ? { stream: deps.log } : {}),
    },
    bodyLimit: 1024 * 1024,
    // Only proxies we run (QBANK_TRUSTED_PROXIES) may name the visitor's address.
    trustProxy: config.trustedProxies.length > 0 && ((address: string) => trust(address)),
  });
  if (config.proxyHeaders === 'cloudflare')
    registerCloudflareEdge(app, trust, config.allowedOrigins);
  app.register(cookie);
  app.addHook('onRequest', createOriginGuard(config.allowedOrigins));
  app.setErrorHandler(handleError);
  registerWebApp(app, config.webDir);

  const identity = createIdentity({
    db,
    clock,
    mailer: createOutboxMailer(db, newId),
    sessionTtlDays: config.sessionTtlDays,
    cookieSecure: config.cookieSecure,
    pairingToken,
    dataDir: config.imports.dataDir,
    requirePairingCode: config.requirePairingCode,
    localPeers: config.localPeers,
    publicOrigin: config.allowedOrigins[0] ?? null,
    operator: config.operator,
    maxUploadMb: Math.floor(config.imports.maxUploadBytes / (1024 * 1024)),
    google: config.google,
  });
  identity.register(app);
  const content = registerContent(app, deps, identity);
  if (config.devOutbox) registerOutboxRoute(app, db);
  registerOperations(app, deps, identity, content);
  if (config.mode === 'accounts') registerOperator(app, deps, identity, content);
  app.get('/api/health', async () => ({ status: 'ok' }));
  return app;
}

/** Backups (local mode) and system health, over what the content capabilities expose (M17). */
function registerOperations(
  app: FastifyInstance,
  deps: AppDeps,
  identity: IdentityModule,
  content: ReturnType<typeof registerContent>,
) {
  const { config, db, clock } = deps;
  const backups = createBackups({ db, clock, dataDir: config.imports.dataDir });
  if (config.mode === 'local') backups.register(app, identity.requireActor);
  app.decorate('backups', backups);
  const health = {
    clock,
    dataDir: config.imports.dataDir,
    ai: content.providers.client,
    aiSetUp: content.providers.isSetUp,
    aiConfigured: content.aiConfigured,
    latestBackup: config.mode === 'local' ? backups.latest : null,
    lastFailure: content.sources.lastFailure,
    logFile: deps.log?.file ?? null,
  };
  registerHealth(app, health, identity.requireActor);
}

declare module 'fastify' {
  interface FastifyInstance {
    /** Runs queued imports now (tests drive the worker through this). */
    importWorker: { drain(): Promise<number> };
    /** The daily backup (local mode): main.ts runs it on a timer, tests call it directly. */
    backups: Backups;
    /** Governed sharing's retention purge (DEC-39): main.ts runs it hourly. */
    sharing: { purge(now: Date): Promise<number> };
    /** The weekly model measurement (Q15): main.ts checks hourly, it runs once a week. */
    measurement: { runDue(): Promise<string> };
    /** Weekly goal reminders (M44): main.ts checks hourly; each account at most once a week. */
    reminders: { remindDue(): Promise<number> };
  }
}

/** The operator's console (M31, DEC-40): accounts mode only; a local install has no operator. */
function registerOperator(
  app: FastifyInstance,
  { config, db, clock }: AppDeps,
  identity: IdentityModule,
  content: ReturnType<typeof registerContent>,
) {
  createOperator({
    db,
    clock,
    newId,
    version: config.version,
    requireActor: identity.requireActor,
    requireOperator: identity.requireOperator,
    contactsOf: identity.contactsOf,
    resetRequests: identity.resetRequests,
    resetLink: identity.resetLink,
    listQueue: content.sources.listQueue,
    workers: config.imports.workers,
    backupStatusFile: config.backupStatusFile,
  }).register(app);
}
