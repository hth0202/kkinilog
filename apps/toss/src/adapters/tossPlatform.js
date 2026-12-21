import { Device, Storage, TossAuth } from '@apps-in-toss/web-framework';
import { configurePlatform, STORAGE_KEY } from '@kkinilog/core';
import { useConfirmStore } from './confirmStore';

const memoryStorage = new Map();
let nativeStorageReady = false;

function hasTossBridge() {
  return typeof window !== 'undefined' && Boolean(window.ReactNativeWebView);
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

export async function hydrateTossStorage() {
  try {
    const raw = await Storage.getItem(STORAGE_KEY);
    nativeStorageReady = true;
    if (typeof raw === 'string') {
      memoryStorage.set(STORAGE_KEY, raw);
      return;
    }
  } catch {
    nativeStorageReady = false;
  }
  try {
    const fallback = window.localStorage?.getItem(STORAGE_KEY);
    if (typeof fallback === 'string') memoryStorage.set(STORAGE_KEY, fallback);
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
      Storage.setItem(key, str).catch((err) => {
        console.error('Toss Storage.setItem failed:', err);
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
  const { authorizationCode, referrer } = await TossAuth.login();
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ authorizationCode, referrer }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.customToken) {
    throw new Error(data?.error || '토스 로그인 서버 인증에 실패했어요');
  }
  return { customToken: data.customToken };
}

export function initTossPlatform() {
  configurePlatform({
    storage: tossStorageAdapter,
    confirm: (options) => useConfirmStore.getState().openConfirm(options),
    auth: {
      signInWithToss: signInWithTossAdapter,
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
