import { GoogleAuthProvider, OAuthProvider, reauthenticateWithCredential, signInWithCredential } from 'firebase/auth';
import { auth } from '@kkinilog/core/sync/firebase';

export function isNativeCapacitor() {
  return Boolean(typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.());
}

function getNativeAuthPlugin() {
  return window.Capacitor?.Plugins?.FirebaseAuthentication ?? null;
}

function getLocalNotificationsPlugin() {
  return window.Capacitor?.Plugins?.LocalNotifications ?? null;
}

async function nativeSignInWithGoogle() {
  const plugin = getNativeAuthPlugin();
  if (!plugin?.signInWithGoogle) throw new Error('네이티브 Google 로그인 플러그인이 설치되지 않았어요');
  const result = await plugin.signInWithGoogle();
  const idToken = result?.credential?.idToken;
  if (!idToken) throw new Error('Google 인증 토큰을 받지 못했어요');
  const credential = GoogleAuthProvider.credential(idToken);
  return signInWithCredential(auth, credential);
}

async function nativeSignInWithApple() {
  const plugin = getNativeAuthPlugin();
  if (!plugin?.signInWithApple) throw new Error('네이티브 Apple 로그인 플러그인이 설치되지 않았어요');
  const result = await plugin.signInWithApple();
  const idToken = result?.credential?.idToken;
  const rawNonce = result?.credential?.nonce;
  if (!idToken) throw new Error('Apple 인증 토큰을 받지 못했어요');
  const provider = new OAuthProvider('apple.com');
  const credential = provider.credential({ idToken, rawNonce });
  return signInWithCredential(auth, credential);
}

async function nativeReauthenticate(user) {
  const providerIds = (user?.providerData || []).map((p) => p.providerId);
  const plugin = getNativeAuthPlugin();
  if (providerIds.includes('apple.com') && !providerIds.includes('google.com') && plugin?.signInWithApple) {
    const result = await plugin.signInWithApple();
    const credential = new OAuthProvider('apple.com').credential({
      idToken: result?.credential?.idToken,
      rawNonce: result?.credential?.nonce,
    });
    return reauthenticateWithCredential(user, credential);
  }
  if (plugin?.signInWithGoogle) {
    const result = await plugin.signInWithGoogle();
    const credential = GoogleAuthProvider.credential(result?.credential?.idToken);
    return reauthenticateWithCredential(user, credential);
  }
  throw new Error('네이티브 재인증 플러그인이 설치되지 않았어요');
}

export function getNativeAuthAdapter() {
  if (!isNativeCapacitor() || !getNativeAuthPlugin()) return {};
  return {
    signInWithGoogle: nativeSignInWithGoogle,
    signInWithApple: nativeSignInWithApple,
    reauthenticate: nativeReauthenticate,
  };
}

// iOS/Android Capacitor 환경에서 일일 컨디션·식사 리마인더 로컬 알림을 예약할 때 사용한다.
export async function scheduleDailyReminder({ id = 1001, hour = 20, minute = 0, title = '끼니록', body = '오늘 드신 끼니와 컨디션을 간단히 남겨볼까요?' } = {}) {
  const plugin = getLocalNotificationsPlugin();
  if (!plugin) return false;
  const perm = await plugin.requestPermissions();
  if (perm?.display !== 'granted') return false;
  await plugin.schedule({
    notifications: [
      {
        id,
        title,
        body,
        schedule: { on: { hour, minute }, repeats: true },
      },
    ],
  });
  return true;
}
