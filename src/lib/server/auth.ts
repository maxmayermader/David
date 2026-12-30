// Owner access (FR-AUTH): one password checked against a scrypt hash, and a signed session cookie.
// Server only: imported by route handlers and the setup script.
import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

/** Low by the owner's choice (FR-AUTH-04): a long random password is much safer. */
export const MIN_PASSWORD = 3;
export const SESSION_MS = 30 * 86_400_000;
const WINDOW_MS = 15 * 60_000;
const MAX_ATTEMPTS = 5;
const KEY_LENGTH = 32;

const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, KEY_LENGTH, (err, key) =>
      err ? reject(err) : resolve(key),
    ),
  );

const same = (a: Buffer, b: Buffer) =>
  a.length === b.length && timingSafeEqual(a, b);

/** "scrypt:<salt>:<hash>" for OWNER_PASSWORD_HASH. */
export async function hashPassword(password: string): Promise<string> {
  if (password.length < MIN_PASSWORD)
    throw new Error(`Use at least ${MIN_PASSWORD} characters`);
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `scrypt:${salt.toString("hex")}:${key.toString("hex")}`;
}

export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  const [scheme, salt, hash] = stored.split(":");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  return same(
    await derive(password, Buffer.from(salt, "hex")),
    Buffer.from(hash, "hex"),
  );
}

const sign = (value: string, secret: string) =>
  createHmac("sha256", secret).update(value).digest("base64url");

export function createSession(secret: string, now = Date.now()): string {
  const expires = String(now + SESSION_MS);
  return `${expires}.${sign(expires, secret)}`;
}

export function verifySession(
  token: string | undefined,
  secret: string,
  now = Date.now(),
): boolean {
  const [expires, mac] = token?.split(".") ?? [];
  if (!expires || !mac) return false;
  return (
    same(Buffer.from(mac), Buffer.from(sign(expires, secret))) &&
    Number(expires) > now
  );
}

/** In memory, so on serverless hosting each instance counts on its own. */
export function createLimiter(max = MAX_ATTEMPTS, windowMs = WINDOW_MS) {
  const seen = new Map<string, number[]>();
  return (address: string, now = Date.now()): boolean => {
    const recent = (seen.get(address) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= max) {
      seen.set(address, recent);
      return false;
    }
    seen.set(address, [...recent, now]);
    return true;
  };
}
