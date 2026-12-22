import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';
import {
  browserLocalPersistence, browserSessionPersistence, connectAuthEmulator, getAuth, GoogleAuthProvider,
  indexedDBLocalPersistence, initializeAuth, OAuthProvider,
} from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectStorageEmulator, getStorage } from 'firebase/storage';

const env = import.meta.env ?? {};

const app = initializeApp({
  apiKey: env.VITE_FIREBASE_API_KEY || 'AIzaSyBY_c_z6l6uY8GY_ehbRDF9LJ4hXMIoH6s',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || 'kkinilog.firebaseapp.com',
  projectId: env.VITE_FIREBASE_PROJECT_ID || 'kkinilog',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || 'kkinilog.firebasestorage.app',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '945942920504',
  appId: env.VITE_FIREBASE_APP_ID || '1:945942920504:web:7f2ea690d1e95038ed15cd',
});

if (typeof window !== 'undefined' && env.VITE_RECAPTCHA_SITE_KEY) {
  initializeAppCheck(app, {
    provider: new ReCaptchaV3Provider(env.VITE_RECAPTCHA_SITE_KEY),
    isTokenAutoRefreshEnabled: true,
  });
}

// getAuth()는 모바일에서 팝업 로그인용 숨은 iframe을 바로 띄운다. iframe이 금지된 앱인토스 빌드는 이를 빼고 초기화한다.
export const auth = env.VITE_AUTH_POPUP === '0'
  ? initializeAuth(app, {
      persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence],
    })
  : getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
export const appleProvider = new OAuthProvider('apple.com');
appleProvider.addScope('email');
appleProvider.addScope('name');
appleProvider.setCustomParameters({ locale: 'ko' });

// 로컬 테스트: VITE_FIREBASE_EMULATOR=1 npm run dev 로 띄우면 Firebase 에뮬레이터에 연결한다.
if (env.DEV && env.VITE_FIREBASE_EMULATOR) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  connectStorageEmulator(storage, '127.0.0.1', 9199);
}
