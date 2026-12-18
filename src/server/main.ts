import { buildApp } from './app.js';
import { loadPairingToken } from './capabilities/identity/index.js';
import { loadVapidKeys } from './capabilities/reminders/index.js';
import { migrateToLatest } from './migrator.js';
import { systemClock } from './platform/clock.js';
import { loadConfig } from './platform/config/index.js';
import { createDb } from './platform/db/index.js';
import { startHeartbeat } from './platform/heartbeat.js';
import { createRotatingLog } from './platform/logging/rotating-file.js';

const config = loadConfig();
const db = createDb(config.databaseUrl);
// A local install updates its own database on start; a hosted one runs `npm run migrate`.
if (config.mode === 'local') await migrateToLatest(db);
const pairingToken = config.mode === 'local' ? loadPairingToken(config.imports.dataDir) : null;
const log = config.mode === 'local' ? createRotatingLog(config.imports.dataDir) : undefined;
const vapid = loadVapidKeys(config.imports.dataDir);
const app = buildApp({
  config,
  db,
  clock: systemClock,
  pairingToken,
  vapid,
  ...(log ? { log } : {}),
});

const shutdown = async () => {
  await app.close();
  await db.destroy();
};
process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);

await app.listen({ host: config.host, port: config.port });
// The uptime ping (M32): the owner's uptime service alerts them when it stops.
if (config.heartbeatUrl) startHeartbeat({ url: config.heartbeatUrl, warn: (m) => app.log.warn(m) });
if (config.mode === 'local') {
  // The daily backup (M17.2): checked at start and every hour; it runs once a day.
  const backUp = () => void app.backups.runDue().catch((error: unknown) => app.log.error(error));
  backUp();
  setInterval(backUp, 60 * 60_000).unref();
}
// Shares keep receivers' records only as long as their policy says (DEC-39): checked hourly.
const purgeShares = () =>
  void app.sharing.purge(systemClock.now()).catch((error: unknown) => app.log.error(error));
purgeShares();
setInterval(purgeShares, 60 * 60_000).unref();
// The approved models are measured weekly on the built-in reference set (Q15): checked hourly.
const measure = () => void app.measurement.runDue().catch((error: unknown) => app.log.error(error));
setInterval(measure, 60 * 60_000).unref();
// Weekly goal reminders (M44): checked hourly, each account reminded at most once a week.
const remind = () => void app.reminders.remindDue().catch((error: unknown) => app.log.error(error));
setInterval(remind, 60 * 60_000).unref();
if (pairingToken) {
  app.log.info(
    `QBank is running for you only. To pair another browser (a phone), open #pair=<code> with the code in ${config.imports.dataDir}/pairing-token`,
  );
}
