import { Device, File as TossFile, Storage, TossAuth } from '@apps-in-toss/web-framework';
import { configurePlatform, STORAGE_KEY, TOSS_UID_KEY, useAppStore } from '@kkinilog/core';
import { toLoginError, utf8ToBase64 } from './bridgeUtils';
import { useConfirmStore } from './confirmStore';

// 로그인 서버(functions/)를 배포한 뒤 VITE_TOSS_LOGIN=1로 켠다. 꺼져 있으면 기록은 기기에만 저장된다.
export const TOSS_LOGIN_ENABLED = import.meta.env.VITE_TOSS_LOGIN === '1';

const memoryStorage = new Map();
let nativeStorageReady = false;

function hasTossBridge() {
  return typeof window !== 'undefined' && Boolean(window.ReactNativeWebView);
}

// 브리지 호출에는 시간제한이 없어 토스 앱이 응답하지 않으면 끝나지 않는다.
function withTimeout(promise, ms = 5000) {
  return Promise.race([
    promise,
    new Promise((_, reject) => { setTimeout(() => reject(new Error('Toss bridge timeout')), ms); }),
  ]);
}

function normalizeDataUri(dataUri) {
  if (!dataUri || typeof dataUri !== 'string') return '';
  if (dataUri.startsWith('data:')) return dataUri;
  return `data:image/jpeg;base64,${dataUri}`;
}

export async function hydrateTossKey(key) {
  if (!nativeStorageReady || memoryStorage.has(key)) return;
  try {
    const raw = await Storage.getItem(key);
    if (typeof raw === 'string') {
      memoryStorage.set(key, raw);
    }
  } catch (err) {
    console.error('Toss Storage.getItem failed:', err);
  }
}

// 토스 저장소를 읽지 못하면 던진다. 빈 상태로 시작하면 기존 기록이 사라진 것처럼 보이고,
// 그 상태에서 저장하면 원래 기록을 덮어쓴다.
export async function hydrateTossStorage() {
  if (hasTossBridge()) {
    const raw = await withTimeout(Storage.getItem(STORAGE_KEY))
      .catch(() => withTimeout(Storage.getItem(STORAGE_KEY)));
    nativeStorageReady = true;
    if (typeof raw === 'string') memoryStorage.set(STORAGE_KEY, raw);
    if (TOSS_LOGIN_ENABLED) await hydrateTossKey(TOSS_UID_KEY);
    return;
  }
  try {
    const saved = window.localStorage?.getItem(STORAGE_KEY);
    if (typeof saved === 'string') memoryStorage.set(STORAGE_KEY, saved);
  } catch {
    /* ignore */
  }
}

const tossStorageAdapter = {
  getItem(key) {
    if (memoryStorage.has(key)) return memoryStorage.get(key);
    if (!nativeStorageReady) {
      try {
        return window.localStorage?.getItem(key) ?? null;
      } catch {
        return null;
      }
    }
    return null;
  },
  setItem(key, value) {
    const str = String(value);
    if (nativeStorageReady) {
      memoryStorage.set(key, str);
      withTimeout(Storage.setItem(key, str)).catch((err) => {
        console.error('Toss Storage.setItem failed:', err);
        if (key === STORAGE_KEY) {
          useAppStore.getState().showToast('기기에 저장하지 못했어요. 앱을 닫기 전에 한 번 더 저장해주세요');
        }
      });
    } else {
      window.localStorage?.setItem(key, str);
      memoryStorage.set(key, str);
    }
  },
  removeItem(key) {
    memoryStorage.delete(key);
    if (nativeStorageReady) {
      Storage.removeItem(key).catch((err) => {
        console.error('Toss Storage.removeItem failed:', err);
      });
    } else {
      try {
        window.localStorage?.removeItem(key);
      } catch {
        /* ignore */
      }
    }
  },
};

async function signInWithTossAdapter() {
  const endpoint = import.meta.env.VITE_TOSS_AUTH_ENDPOINT;
  if (!endpoint) {
    throw new Error('현재 토스 로그인을 준비 중이에요. 잠시 후 다시 시도해주세요');
  }
  const { authorizationCode, referrer } = await TossAuth.login().catch((err) => {
    throw toLoginError(err);
  });
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ authorizationCode, referrer }),
  }).catch((err) => {
    throw toLoginError({ code: 'LOGIN_NETWORK_ERROR', cause: err });
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.customToken) {
    throw new Error(data?.error || '토스 로그인 서버 인증에 실패했어요');
  }
  return { customToken: data.customToken };
}

// 확인하지 못했으면(구버전 토스 앱, 오프라인 등) 연결된 것으로 보고 기록을 지우지 않는다.
async function isTossUnlinked() {
  if (!hasTossBridge()) return false;
  try {
    return (await withTimeout(TossAuth.isIntegrated(), 3000)) === false;
  } catch (err) {
    console.warn('TossAuth.isIntegrated failed:', err);
    return false;
  }
}

export function initTossPlatform() {
  configurePlatform({
    storage: tossStorageAdapter,
    confirm: (options) => useConfirmStore.getState().openConfirm(options),
    auth: {
      signInWithToss: signInWithTossAdapter,
      isTossUnlinked,
    },
  });
}

export function canUseTossMediaBridge() {
  return hasTossBridge();
}

export async function captureTossCamera() {
  const res = await Device.openCamera({ base64: true, maxWidth: 1080 });
  return normalizeDataUri(res?.dataUri);
}

export async function pickTossAlbumPhotos(maxCount) {
  const list = await Device.getPhotos({ maxCount, maxWidth: 1080, base64: true });
  return (Array.isArray(list) ? list : [])
    .map((item) => normalizeDataUri(item?.dataUri))
    .filter(Boolean);
}

export async function saveJsonFile(json, fileName) {
  if (hasTossBridge()) {
    await TossFile.saveBase64({ data: utf8ToBase64(json), fileName, mimeType: 'application/json' });
    return;
  }
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
