// Run: node scripts/toss-functions.test.mjs
import assert from 'node:assert/strict';
import { decodePem, exchangeTossAuthorizationCode, TossApiError } from '../functions/src/tossApi.js';
import {
  getAllowedCorsOrigins,
  timingSafeEquals,
  validateUserKey,
  verifyWebhookSecret,
} from '../functions/src/security.js';
import { mediaErrorMessage, toLoginError, utf8ToBase64 } from '../apps/toss/src/adapters/bridgeUtils.js';

let failures = 0;
async function check(name, run) {
  try { await run(); console.log(`PASS ${name}`); }
  catch (err) { failures++; console.error(`FAIL ${name}: ${err.message}`); }
}

const rawCert = '-----BEGIN CERTIFICATE-----\nTESTCERT\n-----END CERTIFICATE-----';
const rawKey = '-----BEGIN PRIVATE KEY-----\nTESTKEY\n-----END PRIVATE KEY-----';

await check('decodePem supports raw PEM, escaped newlines, and base64 PEM', () => {
  assert.equal(decodePem(rawCert), rawCert);
  assert.equal(decodePem(rawCert.replaceAll('\n', '\\n')), rawCert);
  assert.equal(decodePem(Buffer.from(rawCert).toString('base64')), rawCert);
  assert.throws(() => decodePem(''), TossApiError);
});

await check('exchangeTossAuthorizationCode exchanges code and returns toss_{userKey}', async () => {
  const calls = [];
  const transport = async (req) => {
    calls.push(req);
    if (req.path.endsWith('/generate-token')) {
      assert.equal(req.method, 'POST');
      assert.deepEqual(req.body, { authorizationCode: 'code-123', referrer: 'SANDBOX' });
      assert.equal(req.cert, rawCert);
      assert.equal(req.key, rawKey);
      return { status: 200, text: JSON.stringify({ resultType: 'SUCCESS', success: { accessToken: 'tok-abc' } }) };
    }
    if (req.path.endsWith('/login-me')) {
      assert.equal(req.method, 'GET');
      assert.equal(req.headers.Authorization, 'Bearer tok-abc');
      return { status: 200, text: JSON.stringify({ resultType: 'SUCCESS', success: { userKey: 987654 } }) };
    }
    throw new Error(`Unexpected path: ${req.path}`);
  };
  const result = await exchangeTossAuthorizationCode({
    authorizationCode: 'code-123',
    referrer: 'SANDBOX',
    cert: Buffer.from(rawCert).toString('base64'),
    key: rawKey,
    transport,
  });
  assert.deepEqual(result, { uid: 'toss_987654', userKey: '987654' });
  assert.equal(calls.length, 2);
});

await check('exchangeTossAuthorizationCode maps HTTP 200 FAIL envelope to TossApiError', async () => {
  for (const errorCode of ['4050', '4010', 'invalid_grant']) {
    await assert.rejects(
      () => exchangeTossAuthorizationCode({
        authorizationCode: 'bad-code',
        cert: rawCert,
        key: rawKey,
        transport: async () => ({
          status: 200,
          text: JSON.stringify({ resultType: 'FAIL', error: { errorCode, reason: `err-${errorCode}` } }),
        }),
      }),
      (err) => err instanceof TossApiError && err.errorCode === errorCode && err.status === 401
    );
  }
});

await check('exchangeTossAuthorizationCode rejects blank authorizationCode', async () => {
  await assert.rejects(
    () => exchangeTossAuthorizationCode({ authorizationCode: '   ', cert: rawCert, key: rawKey }),
    (err) => err instanceof TossApiError && err.status === 400 && err.errorCode === 'INVALID_INPUT'
  );
});

await check('timingSafeEquals compares equal, different, and different-length strings safely', () => {
  assert.equal(timingSafeEquals('secret-123', 'secret-123'), true);
  assert.equal(timingSafeEquals('secret-123', 'secret-124'), false);
  assert.equal(timingSafeEquals('short', 'much-longer-secret'), false);
  assert.equal(timingSafeEquals('', ''), true);
});

await check('verifyWebhookSecret accepts valid header or Basic user:secret and rejects invalid', () => {
  const secret = 'whsec_test_value';
  const basicValid = `Basic ${Buffer.from(`toss:${secret}`).toString('base64')}`;
  const basicWrong = `Basic ${Buffer.from('toss:wrong').toString('base64')}`;
  assert.equal(verifyWebhookSecret({ headerSecret: secret }, secret), true);
  assert.equal(verifyWebhookSecret({ authHeader: basicValid }, secret), true);
  assert.equal(verifyWebhookSecret({ headerSecret: 'wrong' }, secret), false);
  assert.equal(verifyWebhookSecret({ authHeader: basicWrong }, secret), false);
  assert.equal(verifyWebhookSecret({ headerSecret: secret }, ''), false);
});

await check('validateUserKey accepts valid IDs and rejects traversal or invalid IDs', () => {
  assert.equal(validateUserKey('987654'), '987654');
  assert.equal(validateUserKey('user_a-1'), 'user_a-1');
  assert.equal(validateUserKey('../admin'), null);
  assert.equal(validateUserKey('a/b'), null);
  assert.equal(validateUserKey('   '), null);
  assert.equal(validateUserKey('x'.repeat(129)), null);
});

await check('getAllowedCorsOrigins allows only Toss mini-app https origins', () => {
  const [re] = getAllowedCorsOrigins('');
  assert.equal(re.test('https://kkinilog.apps.tossmini.com'), true);
  assert.equal(re.test('https://kkinilog.private-apps.tossmini.com'), true);
  assert.equal(re.test('https://evil.com'), false);
  assert.equal(re.test('http://kkinilog.apps.tossmini.com'), false);
  const withExtra = getAllowedCorsOrigins('https://custom.example.com');
  assert.equal(withExtra.includes('https://custom.example.com'), true);
  const withHttpExtra = getAllowedCorsOrigins('http://insecure.example.com');
  assert.equal(withHttpExtra.length, 1);
});

await check('exchangeTossAuthorizationCode rejects oversized code and invalid userKey', async () => {
  await assert.rejects(
    () => exchangeTossAuthorizationCode({ authorizationCode: 'a'.repeat(2049), cert: rawCert, key: rawKey }),
    (err) => err instanceof TossApiError && err.status === 400 && err.errorCode === 'INVALID_INPUT'
  );
  await assert.rejects(
    () => exchangeTossAuthorizationCode({
      authorizationCode: 'code-123',
      cert: rawCert,
      key: rawKey,
      transport: async (req) => req.path.endsWith('/generate-token')
        ? { status: 200, text: JSON.stringify({ resultType: 'SUCCESS', success: { accessToken: 'tok-abc' } }) }
        : { status: 200, text: JSON.stringify({ resultType: 'SUCCESS', success: { userKey: 'bad/key' } }) },
    }),
    (err) => err instanceof TossApiError && err.status === 502 && err.errorCode === 'INVALID_USER_KEY'
  );
});

await check('toLoginError treats both Toss cancel codes as cancellation only', () => {
  for (const code of ['LOGIN_NOT_COMPLETED', 'LOGIN_CODE_NOT_EXIST']) {
    assert.equal(toLoginError({ code }).code, 'TOSS_AUTH_CANCELLED');
    assert.equal(toLoginError({ errorCode: code }).code, 'TOSS_AUTH_CANCELLED');
  }
  assert.equal(toLoginError({ code: 'LOGIN_FAILED', message: 'raw' }).code, 'LOGIN_FAILED');
  assert.match(toLoginError({ code: 'LOGIN_NETWORK_ERROR' }).message, /인터넷 연결/);
  assert.doesNotMatch(toLoginError(new Error('raw')).message, /raw/);
});

await check('mediaErrorMessage stays silent on cancel and never leaks raw errors', () => {
  assert.equal(mediaErrorMessage({ code: 'CANCELED' }, '카메라'), null);
  assert.match(mediaErrorMessage({ code: 'OS_PERMISSION_DENIED' }, '카메라'), /휴대폰 설정/);
  assert.match(mediaErrorMessage({ code: 'PERMISSION_DENIED' }, '앨범'), /앨범 사용을 허용/);
  assert.doesNotMatch(mediaErrorMessage(new Error('raw'), '앨범'), /raw/);
});

await check('utf8ToBase64 round-trips Korean text beyond one chunk', () => {
  const text = '김밥🍙'.repeat(20000);
  assert.equal(Buffer.from(utf8ToBase64(text), 'base64').toString('utf8'), text);
});

console.log(`${failures} failure(s)`);
process.exit(failures ? 1 : 0);
