import https from 'node:https';
import { validateUserKey } from './security.js';

const TOSS_API_HOST = 'apps-in-toss-api.toss.im';

export class TossApiError extends Error {
  constructor(message, { status = 500, errorCode = 'TOSS_API_ERROR' } = {}) {
    super(message);
    this.name = 'TossApiError';
    this.status = status;
    this.errorCode = errorCode;
  }
}

export function decodePem(raw) {
  if (!raw || typeof raw !== 'string') {
    throw new TossApiError('인증서 값이 비어 있어요', { status: 500, errorCode: 'MISSING_CERT' });
  }
  const trimmed = raw.trim().replace(/\\n/g, '\n');
  if (trimmed.includes('-----BEGIN')) return trimmed;
  return Buffer.from(trimmed, 'base64').toString('utf8');
}

function defaultHttpsTransport({ hostname, path, method, headers, body, cert, key }) {
  return new Promise((resolve, reject) => {
    const payload = body !== undefined ? JSON.stringify(body) : null;
    const reqHeaders = {
      Accept: 'application/json',
      ...headers,
    };
    if (payload !== null) {
      reqHeaders['Content-Type'] = 'application/json';
      reqHeaders['Content-Length'] = Buffer.byteLength(payload);
    }
    const agent = new https.Agent({ cert, key });
    const req = https.request(
      { hostname, port: 443, path, method, headers: reqHeaders, agent, timeout: 10_000 },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          resolve({ status: res.statusCode ?? 500, text });
        });
      }
    );
    req.on('timeout', () => {
      req.destroy(new TossApiError('토스 서버 응답 시간이 초과됐어요', { status: 504, errorCode: 'TIMEOUT' }));
    });
    req.on('error', (err) => reject(err));
    if (payload !== null) req.write(payload);
    req.end();
  });
}

export async function requestTossApi({
  path,
  method = 'GET',
  body,
  accessToken,
  cert,
  key,
  transport = defaultHttpsTransport,
}) {
  const headers = {};
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const res = await transport({
    hostname: TOSS_API_HOST,
    path,
    method,
    headers,
    body,
    cert: decodePem(cert),
    key: decodePem(key),
  });

  let data;
  try {
    data = JSON.parse(res.text || '{}');
  } catch {
    throw new TossApiError('토스 API 응답을 해석하지 못했어요', {
      status: res.status >= 400 ? res.status : 502,
      errorCode: 'INVALID_RESPONSE',
    });
  }

  if (res.status < 200 || res.status >= 300) {
    throw new TossApiError(data?.error?.reason || data?.message || '토스 API 호출에 실패했어요', {
      status: res.status,
      errorCode: String(data?.error?.errorCode || data?.error || `HTTP_${res.status}`),
    });
  }

  if (data?.resultType && data.resultType !== 'SUCCESS') {
    const errInfo = data.error || {};
    throw new TossApiError(errInfo.reason || '토스 인증 요청이 거부됐어요', {
      status: 401,
      errorCode: String(errInfo.errorCode || data.resultType),
    });
  }

  return data?.success ?? data;
}

export async function exchangeTossAuthorizationCode({
  authorizationCode,
  referrer = 'DEFAULT',
  cert,
  key,
  transport,
}) {
  if (!authorizationCode || typeof authorizationCode !== 'string' || !authorizationCode.trim()) {
    throw new TossApiError('authorizationCode가 필요해요', { status: 400, errorCode: 'INVALID_INPUT' });
  }
  const trimmedCode = authorizationCode.trim();
  if (trimmedCode.length > 2048) {
    throw new TossApiError('authorizationCode 형식이 올바르지 않아요', { status: 400, errorCode: 'INVALID_INPUT' });
  }
  if (referrer !== undefined && (typeof referrer !== 'string' || referrer.trim().length > 64)) {
    throw new TossApiError('referrer 형식이 올바르지 않아요', { status: 400, errorCode: 'INVALID_INPUT' });
  }
  const normalizedReferrer = typeof referrer === 'string' && referrer.trim() ? referrer.trim() : 'DEFAULT';

  const tokenResult = await requestTossApi({
    path: '/api-partner/v1/apps-in-toss/user/oauth2/generate-token',
    method: 'POST',
    body: {
      authorizationCode: trimmedCode,
      referrer: normalizedReferrer,
    },
    cert,
    key,
    transport,
  });

  const accessToken = tokenResult?.accessToken;
  if (!accessToken) {
    throw new TossApiError('토스 액세스 토큰을 받지 못했어요', { status: 502, errorCode: 'MISSING_ACCESS_TOKEN' });
  }

  const profile = await requestTossApi({
    path: '/api-partner/v1/apps-in-toss/user/oauth2/login-me',
    method: 'GET',
    accessToken,
    cert,
    key,
    transport,
  });

  const userKey = profile?.userKey;
  if (userKey === undefined || userKey === null || String(userKey).trim() === '') {
    throw new TossApiError('토스 사용자 식별자를 받지 못했어요', { status: 502, errorCode: 'MISSING_USER_KEY' });
  }

  const normalizedKey = validateUserKey(userKey);
  if (!normalizedKey) {
    throw new TossApiError('토스 사용자 식별자 형식이 올바르지 않아요', { status: 502, errorCode: 'INVALID_USER_KEY' });
  }
  return {
    uid: `toss_${normalizedKey}`,
    userKey: normalizedKey,
  };
}
