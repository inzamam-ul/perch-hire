import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

export const AUTH_COOKIE = 'perch_hire_session';
export const SESSION_DURATION_MS = 12 * 60 * 60 * 1000;

function derivePasswordKey(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const [algorithm, saltHex, keyHex] = storedHash.split('$');
  if (algorithm !== 'scrypt' || !/^[a-f0-9]{32}$/i.test(saltHex ?? '') || !/^[a-f0-9]{128}$/i.test(keyHex ?? '')) {
    return false;
  }
  const expected = Buffer.from(keyHex, 'hex');
  const actual = await derivePasswordKey(password, Buffer.from(saltHex, 'hex'));
  return timingSafeEqual(expected, actual);
}

export function createSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
