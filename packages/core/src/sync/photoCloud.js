import {
  Bytes, collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, writeBatch,
} from 'firebase/firestore';
import {
  deleteObject, getBytes, getMetadata, listAll, ref as storageRef, uploadBytes,
} from 'firebase/storage';
import { db, storage } from './firebase';
import { getPlatform } from '../platform';
import { getPhoto, putPhoto } from '../utils/photoDB';
import { bytesToDataUrl, dataUrlToBytes, optimizePhoto } from '../utils/photo';

// 클라우드 사진: Firebase Storage 우선(users/{uid}/photos/{photoId}),
// 미활성화/권한 거부 환경에서는 기존 Firestore(users/{uid}/photos/{photoId})로 자동 폴백한다.
const syncedKey = (uid) => `kkinilog-photos-synced-${uid}`;
const photoDocRef = (uid, id) => doc(db, 'users', uid, 'photos', id);
const photoBlobRef = (uid, id) => storageRef(storage, `users/${uid}/photos/${id}`);
const MISSING_CACHE_TTL = 60_000;
const STORAGE_FALLBACK_CODES = new Set([
  'storage/unauthorized',
  'storage/bucket-not-found',
  'storage/project-not-found',
  'storage/unknown',
]);

function readSynced(uid) {
  try {
    return new Set(JSON.parse(getPlatform().storage.getItem(syncedKey(uid)) || '[]'));
  } catch {
    return new Set();
  }
}

function writeSynced(uid, set) {
  try {
    getPlatform().storage.setItem(syncedKey(uid), JSON.stringify([...set]));
  } catch {
    /* ignore */
  }
}

export function clearSyncedPhotosKey(uid) {
  if (!uid) return;
  try {
    getPlatform().storage.removeItem(syncedKey(uid));
  } catch {
    /* ignore */
  }
}

function defaultStorageAvailable() {
  const env = import.meta.env ?? {};
  return (env.VITE_PHOTO_BACKEND ?? 'auto') !== 'firestore';
}

const missingInCloud = new Map(); // id -> timestamp (다른 기기 업로드 직전 조회 시 영구 누락 방지)
let storageAvailable = defaultStorageAvailable();
let uploading = null;
let uploadingUid = null;
let uploadAgain = false;

export function resetPhotoCloudCache() {
  missingInCloud.clear();
  storageAvailable = defaultStorageAvailable();
}

function isStorageUnavailableError(err) {
  return STORAGE_FALLBACK_CODES.has(err?.code);
}

// 기록에 쓰였는데 아직 안 올린 사진을 올린다. 여러 번 불려도 한 번에 하나씩만 돈다.
export function uploadPendingPhotos(uid, meals) {
  if (uploading) {
    if (uploadingUid !== uid) return uploading.then(() => uploadPendingPhotos(uid, meals));
    uploadAgain = true;
    return uploading;
  }
  uploadingUid = uid;
  uploading = (async () => {
    let allSaved = true;
    do {
      uploadAgain = false;
      const synced = readSynced(uid);
      const ids = [...new Set(meals().flatMap((m) => m.photos))].filter((id) => !synced.has(id));
      for (const id of ids) {
        const local = await getPhoto(id);
        if (!local) continue;
        let optimized;
        try {
          optimized = await optimizePhoto(local);
        } catch {
          allSaved = false;
          continue; // 기기 사진이 손상돼 읽을 수 없으면 건너뛴다
        }
        // 기기에도 같은 한 벌만 남긴다(예전 큰 사진 교체).
        if (optimized !== local) await putPhoto(id, optimized).catch(() => {});
        const { type, bytes } = dataUrlToBytes(optimized);

        let uploaded = false;
        if (storageAvailable) {
          try {
            await uploadBytes(photoBlobRef(uid, id), bytes, { contentType: type });
            uploaded = true;
          } catch (err) {
            if (!isStorageUnavailableError(err)) {
              console.error('Photo Storage upload failed:', err);
              return false;
            }
            storageAvailable = false;
          }
        }

        if (!uploaded) {
          try {
            await setDoc(photoDocRef(uid, id), {
              data: Bytes.fromUint8Array(bytes),
              type,
              createdAt: serverTimestamp(),
            });
          } catch (err) {
            console.error('Photo upload failed:', err);
            return false; // 오프라인 등: 다음 동기화 때 다시 시도
          }
        }

        missingInCloud.delete(id);
        synced.add(id);
        writeSynced(uid, synced);
      }
    } while (uploadAgain);
    return allSaved;
  })().catch((err) => {
    console.error('Photo upload failed:', err);
    return false;
  }).finally(() => { uploading = null; uploadingUid = null; });
  return uploading;
}

// 이 기기에 없는 사진을 클라우드(Storage → legacy Firestore 순)에서 받아 기기에 저장한다.
export async function fetchCloudPhoto(uid, id) {
  const missedAt = missingInCloud.get(id);
  if (missedAt && Date.now() - missedAt < MISSING_CACHE_TTL) return null;

  let data = null;

  if (storageAvailable) {
    try {
      const ref = photoBlobRef(uid, id);
      const [buffer, meta] = await Promise.all([getBytes(ref), getMetadata(ref).catch(() => null)]);
      const type = meta?.contentType || 'image/webp';
      data = bytesToDataUrl(type, new Uint8Array(buffer));
    } catch (err) {
      if (isStorageUnavailableError(err)) {
        storageAvailable = false;
      } else if (err?.code !== 'storage/object-not-found') {
        console.error('Photo Storage download failed:', err);
      }
    }
  }

  if (!data) {
    try {
      const snap = await getDoc(photoDocRef(uid, id));
      const saved = snap.exists() ? snap.data() : null;
      data = saved?.data instanceof Bytes ? bytesToDataUrl(saved.type, saved.data.toUint8Array()) : null;
    } catch (err) {
      console.error('Photo download failed:', err);
      return null;
    }
  }

  if (!data) {
    missingInCloud.set(id, Date.now());
    return null;
  }

  missingInCloud.delete(id);
  await putPhoto(id, data).catch(() => {});
  const synced = readSynced(uid);
  synced.add(id);
  writeSynced(uid, synced);
  return data;
}

export function deleteCloudPhotos(uid, ids) {
  const synced = readSynced(uid);
  ids.forEach((id) => {
    synced.delete(id);
    missingInCloud.delete(id);
    if (storageAvailable) {
      deleteObject(photoBlobRef(uid, id)).catch((err) => {
        if (err?.code !== 'storage/object-not-found' && !isStorageUnavailableError(err)) {
          console.error('Photo Storage delete failed:', err);
        }
      });
    }
    deleteDoc(photoDocRef(uid, id)).catch((err) => console.error('Photo delete failed:', err));
  });
  writeSynced(uid, synced);
}

// 회원 탈퇴 시 Storage + legacy Firestore users/{uid}/photos 하위의 모든 사진을 일괄 삭제한다.
export async function deleteAllCloudPhotos(uid) {
  if (storageAvailable) {
    try {
      const listed = await listAll(storageRef(storage, `users/${uid}/photos`));
      await Promise.all(
        listed.items.map((itemRef) =>
          deleteObject(itemRef).catch((err) => {
            if (err?.code !== 'storage/object-not-found') throw err;
          })
        )
      );
    } catch (err) {
      if (isStorageUnavailableError(err)) {
        storageAvailable = false;
      } else if (err?.code !== 'storage/object-not-found') {
        console.error('Photo Storage wipe failed:', err);
      }
    }
  }

  const snap = await getDocs(collection(db, 'users', uid, 'photos'));
  const docs = snap.docs;
  for (let i = 0; i < docs.length; i += 400) {
    const batch = writeBatch(db);
    docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  clearSyncedPhotosKey(uid);
  resetPhotoCloudCache();
}
