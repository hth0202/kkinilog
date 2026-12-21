import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { onRequest } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { getAllowedCorsOrigins, validateUserKey, verifyWebhookSecret } from './security.js';
import { exchangeTossAuthorizationCode, TossApiError } from './tossApi.js';

initializeApp();

const TOSS_MTLS_CERT = defineSecret('TOSS_MTLS_CERT');
const TOSS_MTLS_KEY = defineSecret('TOSS_MTLS_KEY');
const TOSS_DISCONNECT_SECRET = defineSecret('TOSS_DISCONNECT_SECRET');

async function deleteSubcollection(colRef) {
  const snap = await colRef.get();
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = getFirestore().batch();
    snap.docs.slice(i, i + 400).forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
  }
}

export const tossAuth = onRequest(
  {
    region: 'asia-northeast3',
    cors: getAllowedCorsOrigins(),
    maxInstances: 10,
    timeoutSeconds: 20,
    memory: '256MiB',
    secrets: [TOSS_MTLS_CERT, TOSS_MTLS_KEY],
  },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method Not Allowed' });
      return;
    }

    try {
      const { authorizationCode, referrer } = req.body || {};
      const { uid, userKey } = await exchangeTossAuthorizationCode({
        authorizationCode,
        referrer,
        cert: TOSS_MTLS_CERT.value(),
        key: TOSS_MTLS_KEY.value(),
      });
      const customToken = await getAuth().createCustomToken(uid, {
        provider: 'toss',
        tossUserKey: userKey,
      });
      res.status(200).json({ customToken, uid });
    } catch (err) {
      if (err instanceof TossApiError) {
        const message = err.status >= 500 ? '토스 인증 처리 중 오류가 발생했어요' : err.message;
        res.status(err.status).json({ error: message, errorCode: err.errorCode });
        return;
      }
      console.error('tossAuth unexpected error:', err);
      res.status(500).json({ error: '토스 로그인 처리 중 오류가 발생했어요' });
    }
  }
);

export const tossDisconnect = onRequest(
  {
    region: 'asia-northeast3',
    cors: false,
    maxInstances: 10,
    timeoutSeconds: 60,
    memory: '256MiB',
    secrets: [TOSS_DISCONNECT_SECRET],
  },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method Not Allowed' });
      return;
    }

    if (
      !verifyWebhookSecret(
        {
          headerSecret: req.get('x-toss-disconnect-secret'),
          authHeader: req.get('authorization') || '',
        },
        TOSS_DISCONNECT_SECRET.value()
      )
    ) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const userKey = validateUserKey(req.body?.userKey);
    if (!userKey) {
      res.status(400).json({ error: '유효한 userKey가 필요해요' });
      return;
    }

    const uid = `toss_${userKey}`;
    const db = getFirestore();
    const userRef = db.collection('users').doc(uid);

    try {
      await deleteSubcollection(userRef.collection('months'));
      await deleteSubcollection(userRef.collection('photos'));
      await userRef.delete();
      try {
        await getStorage().bucket().deleteFiles({ prefix: `users/${uid}/photos/` });
      } catch (err) {
        console.warn('Storage prefix cleanup warning:', err?.message);
      }
      try {
        await getAuth().deleteUser(uid);
      } catch (err) {
        if (err?.code !== 'auth/user-not-found') throw err;
      }
      res.status(200).json({ ok: true });
    } catch (err) {
      console.error('tossDisconnect failed:', err);
      res.status(500).json({ error: '연결 해제 데이터 삭제 실패' });
    }
  }
);
