import { generateKeyPairSync, type webcrypto } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** The server's Web Push identity (VAPID, RFC 8292): one P-256 key pair per install. */
type JsonWebKey = webcrypto.JsonWebKey;

export interface VapidKeys {
  /** The private key, as a JWK (it never leaves the data directory). */
  privateJwk: JsonWebKey;
  /** The public key, uncompressed and base64url, as browsers take it (`applicationServerKey`). */
  publicKey: string;
}

const fromB64 = (text: string) => Buffer.from(text, 'base64url');

function publicKeyOf(jwk: JsonWebKey): string {
  if (!jwk.x || !jwk.y) throw new Error('vapid.json has no public point');
  return Buffer.concat([Buffer.from([4]), fromB64(jwk.x), fromB64(jwk.y)]).toString('base64url');
}

/**
 * Created once in the data directory, readable only by its owner, like the pairing code. Deleting
 * the file and restarting issues a new pair; browsers then subscribe again.
 */
export function loadVapidKeys(dataDir: string): VapidKeys {
  const file = join(dataDir, 'vapid.json');
  if (!existsSync(file)) {
    mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const jwk = privateKey.export({ format: 'jwk' });
    writeFileSync(file, `${JSON.stringify(jwk)}\n`, { mode: 0o600, flag: 'wx' });
  }
  const privateJwk = JSON.parse(readFileSync(file, 'utf8')) as JsonWebKey;
  return { privateJwk, publicKey: publicKeyOf(privateJwk) };
}
