import crypto from 'node:crypto';

export const ALLOWED_TOSS_ORIGIN_RE = /^https:\/\/[a-z0-9-]+\.(?:private-)?apps\.tossmini\.com$/;
export const USER_KEY_RE = /^[A-Za-z0-9_-]{1,128}$/;

export function timingSafeEquals(a, b) {
  const hashA = crypto.createHash('sha256').update(String(a ?? ''), 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(String(b ?? ''), 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function verifyWebhookSecret({ headerSecret, authHeader = '' } = {}, expected) {
  if (!expected || !String(expected).trim()) return false;
  if (headerSecret && timingSafeEquals(headerSecret, expected)) return true;

  if (authHeader.startsWith('Basic ')) {
    const decoded = Buffer.from(authHeader.slice(6), 'base64').toString('utf8');
    const sepIdx = decoded.indexOf(':');
    const token = sepIdx >= 0 ? decoded.slice(sepIdx + 1) : decoded;
    if (timingSafeEquals(token, expected)) return true;
  }
  return false;
}

export function validateUserKey(userKey) {
  if (userKey === undefined || userKey === null) return null;
  const trimmed = String(userKey).trim();
  if (!USER_KEY_RE.test(trimmed)) return null;
  return trimmed;
}

export function getAllowedCorsOrigins(extraOrigin = process.env.TOSS_ALLOWED_ORIGIN) {
  const origins = [ALLOWED_TOSS_ORIGIN_RE];
  const trimmed = typeof extraOrigin === 'string' ? extraOrigin.trim() : '';
  if (trimmed.startsWith('https://')) {
    origins.push(trimmed);
  }
  return origins;
}
