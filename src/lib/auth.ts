import { createHash, randomBytes } from 'crypto';
import { getSetting, setSetting } from '@/lib/db/settings';

const SESSION_SECRET = process.env.SESSION_SECRET || 'freight-agent-default-secret-change-me';
const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000; // 7 days

function hashPassword(password: string): string {
  return createHash('sha256').update(password).digest('hex');
}

export function setAppPassword(password: string): void {
  setSetting('app_password', hashPassword(password));
}

export function verifyPassword(password: string): boolean {
  const stored = getSetting('app_password');
  if (!stored) return false;
  return stored === hashPassword(password);
}

export function isPasswordSet(): boolean {
  const stored = getSetting('app_password');
  return !!stored && stored.length > 0;
}

export function createSessionToken(): string {
  const payload = {
    ts: Date.now(),
    exp: Date.now() + SESSION_DURATION,
    nonce: randomBytes(8).toString('hex'),
  };
  const data = JSON.stringify(payload);
  const signature = createHash('sha256').update(data + SESSION_SECRET).digest('hex');
  return Buffer.from(JSON.stringify({ data, signature })).toString('base64');
}

export function validateSessionToken(token: string): boolean {
  try {
    const { data, signature } = JSON.parse(Buffer.from(token, 'base64').toString());
    const expected = createHash('sha256').update(data + SESSION_SECRET).digest('hex');
    if (signature !== expected) return false;
    const payload = JSON.parse(data);
    return payload.exp > Date.now();
  } catch {
    return false;
  }
}
