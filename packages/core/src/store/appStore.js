import { create } from 'zustand';
import { deleteDoc, doc } from 'firebase/firestore';
import {
  deleteUser, GoogleAuthProvider, OAuthProvider, getRedirectResult, linkWithPopup, linkWithRedirect,
  reauthenticateWithPopup, signInWithCredential, signInWithCustomToken, signInWithPopup,
  signInWithRedirect, signOut as firebaseSignOut,
} from 'firebase/auth';
import { db, auth, googleProvider, appleProvider } from '../sync/firebase';
import { getPlatform } from '../platform';
import {
  DEFAULT_TAGS, DEFAULT_TRACKED_TAGS, TRACKED_TAG_LIMIT,
  FULLNESS_OPTIONS, CARB_OPTIONS, SPEED_OPTIONS,
  CONDITION_NOTE_LIMIT, MAX_PHOTOS_PER_MEAL, SETTINGS_VERSION, STORAGE_KEY, TOSS_UID_KEY, MEAL_SLOTS,
} from '../constants';
import { effectiveDateKey, dateFromKey, formatDateKey, todayKey } from '../utils/date';
import { tagsForSlot, migrateSpeed, slotIsTaken } from '../utils/meal';
import { trimMealTitle, trimMealMemo } from '../utils/text';
import { createBackupPayload, parseBackupJson } from '../utils/backup';
import { clearAllPhotos, deletePhoto, getPhoto } from '../utils/photoDB';
import {
  deleteAllCloudMonths, resetCloudSyncCache, syncStateToCloud,
} from '../sync/cloudSync';
import {
  clearSyncedPhotosKey, deleteAllCloudPhotos, deleteCloudPhotos, fetchCloudPhoto,
  resetPhotoCloudCache, uploadPendingPhotos,
} from '../sync/photoCloud';

const validIds = DEFAULT_TAGS.map((t) => t.id);
const removedIds = ['slow', 'overeat', 'sweet-drink'];
const TOMBSTONE_TTL = 180 * 86400000;
const RECENT_LOGIN_MS = 4 * 60 * 1000;

const toNum = (v, fallback) => (Number.isFinite(Number(v)) ? Number(v) : fallback);

function safeParseJson(json, label) {
  try {
    const parsed = JSON.parse(json || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (err) {
    console.warn(`${label} JSON parse failed:`, err);
    return {};
  }
}

export function normalizeState(raw = {}) {
  const shouldRefresh = raw.settingsVersion !== SETTINGS_VERSION;
  const savedTags = Array.isArray(raw.selectedTags)
    ? raw.selectedTags.filter((id) => validIds.includes(id) && !removedIds.includes(id))
    : null;
  const selectedTags = shouldRefresh || !savedTags
    ? validIds
    : [...new Set([...savedTags, ...validIds.filter((id) => !raw.selectedTags.includes(id) && !removedIds.includes(id))])];
  const trackedTags = Array.isArray(raw.trackedTags)
    ? raw.trackedTags.filter((id) => validIds.includes(id))
    : DEFAULT_TRACKED_TAGS;

  return {
    meals: Array.isArray(raw.meals)
      ? raw.meals.map((meal) => {
          const ms = migrateSpeed(meal.speed);
          const rawPhotos = Array.isArray(meal.photos) ? meal.photos : meal.photo ? [meal.photo] : [];
          const { photo: _p, photos: _ph, isNew: _n, ...rest } = meal;
          const createdAt = toNum(meal.createdAt, 0);
          return {
            ...rest,
            title: trimMealTitle(meal.title || ''),
            memo: trimMealMemo(meal.memo || ''),
            mealTime: typeof meal.mealTime === 'string' ? meal.mealTime : '',
            createdAt,
            updatedAt: toNum(meal.updatedAt, createdAt),
            tags: tagsForSlot((Array.isArray(meal.tags) ? meal.tags : []).filter((id) => validIds.includes(id) && !removedIds.includes(id)), meal.slot),
            fullness: FULLNESS_OPTIONS.includes(meal.fullness) ? meal.fullness : '적당함',
            carbs: CARB_OPTIONS.includes(meal.carbs) ? meal.carbs : '보통',
            speed: SPEED_OPTIONS.includes(ms) ? ms : '모르겠음',
            photos: rawPhotos.filter((p) => typeof p === 'string' && p).slice(0, MAX_PHOTOS_PER_MEAL),
          };
        })
      : [],
    selectedTags: selectedTags.length ? selectedTags : validIds,
    trackedTags: [...new Set(trackedTags)].slice(0, TRACKED_TAG_LIMIT),
    favorites: Array.isArray(raw.favorites)
      ? raw.favorites.map((f) => {
          const lastUsedAt = toNum(f.lastUsedAt, 0);
          return {
            id: typeof f.id === 'string' ? f.id : crypto.randomUUID(),
            fromMealId: typeof f.fromMealId === 'string' ? f.fromMealId : null,
            name: String(f.name || f.title || '').slice(0, 30).trim(),
            slot: ['아침', '점심', '저녁', '간식', '음료'].includes(f.slot) ? f.slot : '점심',
            title: trimMealTitle(f.title || ''),
            tags: tagsForSlot((Array.isArray(f.tags) ? f.tags : []).filter((id) => validIds.includes(id) && !removedIds.includes(id)), f.slot),
            fullness: FULLNESS_OPTIONS.includes(f.fullness) ? f.fullness : '적당함',
            carbs: CARB_OPTIONS.includes(f.carbs) ? f.carbs : '보통',
            speed: SPEED_OPTIONS.includes(migrateSpeed(f.speed)) ? migrateSpeed(f.speed) : '모르겠음',
            memo: trimMealMemo(f.memo || ''),
            lastUsedAt,
            updatedAt: toNum(f.updatedAt, lastUsedAt),
          };
        })
      : [],
    settingsVersion: SETTINGS_VERSION,
    dailyNotes: raw.dailyNotes && typeof raw.dailyNotes === 'object' && !Array.isArray(raw.dailyNotes)
      ? Object.fromEntries(
          Object.entries(raw.dailyNotes)
            .filter(([k, v]) => typeof k === 'string' && v && typeof v === 'object' && ['good', 'ok', 'bad'].includes(v.mood))
            .map(([k, v]) => [k, {
              mood: v.mood,
              memo: typeof v.memo === 'string' ? Array.from(v.memo).slice(0, CONDITION_NOTE_LIMIT).join('') : '',
              updatedAt: toNum(v.updatedAt, 0),
            }])
        )
      : {},
    conditionPromptHour: Number.isInteger(raw.conditionPromptHour) && raw.conditionPromptHour >= 0 && raw.conditionPromptHour <= 23
      ? raw.conditionPromptHour : 6,
    lastConditionSkippedDate: typeof raw.lastConditionSkippedDate === 'string'
      ? raw.lastConditionSkippedDate : null,
    settingsUpdatedAt: toNum(raw.settingsUpdatedAt, 0),
    deleted: normalizeDeleted(raw.deleted),
  };
}

// 삭제 기록(tombstone): { [id]: 삭제 시각 }. 다른 기기에서 지운 항목이 병합으로 되살아나지 않게 한다.
function normalizeDeleted(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const cutoff = Date.now() - TOMBSTONE_TTL;
  return Object.fromEntries(
    Object.entries(raw).filter(([, ts]) => Number.isFinite(ts) && ts > cutoff)
  );
}

// 같은 id면 updatedAt이 더 최신인 쪽을 쓰고, 동률이면 클라우드를 우선한다.
function mergeById(cloudItems, localItems, deleted) {
  const byId = new Map();
  cloudItems.forEach((item) => byId.set(item.id, item));
  localItems.forEach((item) => {
    const existing = byId.get(item.id);
    if (!existing || (item.updatedAt ?? 0) > (existing.updatedAt ?? 0)) byId.set(item.id, item);
  });
  return [...byId.values()].filter((item) => !(deleted[item.id] && deleted[item.id] >= (item.updatedAt ?? 0)));
}

function mergeStates(cloudRaw, localRaw) {
  const cloud = normalizeState(cloudRaw || {});
  const local = normalizeState(localRaw || {});

  const deleted = { ...cloud.deleted };
  Object.entries(local.deleted).forEach(([id, ts]) => {
    deleted[id] = Math.max(deleted[id] ?? 0, ts);
  });

  const dailyNotes = { ...cloud.dailyNotes };
  Object.entries(local.dailyNotes).forEach(([key, note]) => {
    if (!dailyNotes[key] || note.updatedAt > dailyNotes[key].updatedAt) dailyNotes[key] = note;
  });

  const settingsSource = local.settingsUpdatedAt > cloud.settingsUpdatedAt ? local : cloud;
  const skipped = [cloud.lastConditionSkippedDate, local.lastConditionSkippedDate].filter(Boolean).sort().pop() ?? null;

  return normalizeState({
    ...cloud,
    selectedTags: settingsSource.selectedTags,
    trackedTags: settingsSource.trackedTags,
    conditionPromptHour: settingsSource.conditionPromptHour,
    settingsUpdatedAt: settingsSource.settingsUpdatedAt,
    lastConditionSkippedDate: skipped,
    meals: mergeById(cloud.meals, local.meals, deleted),
    favorites: mergeById(cloud.favorites, local.favorites, deleted),
    dailyNotes,
    deleted,
  });
}

function writeLocal(state) {
  try {
    getPlatform().storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (err) {
    console.error('Local save failed:', err);
    return false;
  }
}

function readLocal() {
  try {
    return safeParseJson(getPlatform().storage.getItem(STORAGE_KEY), 'Local state');
  } catch {
    return {};
  }
}

function toUserInfo(user) {
  return user
    ? { uid: user.uid, isAnonymous: user.isAnonymous, displayName: user.displayName, email: user.email }
    : null;
}

function isRedirectFallback(err) {
  return err?.code === 'auth/popup-blocked' || err?.code === 'auth/operation-not-supported-in-this-environment';
}

function isPopupCancelled(err) {
  return err?.code === 'auth/popup-closed-by-user' || err?.code === 'auth/cancelled-popup-request';
}

let cloudSaveTimer = null;
let toastTimer = null;
let activeSync = null;
let activeSyncUid = null;
let syncAgain = false;

async function runSingleSync(get, set, currentUser) {
  const localBeforeMeals = get().appState?.meals ?? [];

  try {
    const { merged, cloudBeforeMeals } = await syncStateToCloud({
      uid: currentUser.uid,
      getLocalState: () => get().appState ?? readLocal(),
      normalizeState,
      mergeStates,
      safeParseJson,
    });
    // 동기화 도중 계정이 바뀌었으면 결과를 버린다.
    if (get().currentUser?.uid !== currentUser.uid) return false;
    // 동기화 도중 생긴 로컬 변경까지 반영한다.
    const next = mergeStates(merged, get().appState);
    if (!writeLocal(next)) {
      set({ syncStatus: 'error' });
      get().showToast('동기화한 기록을 기기에 저장하지 못했어요. 저장 공간을 확인해주세요');
      return false;
    }
    set({ appState: next });
    get().refreshToday();

    // 다른 기기에서 삭제된(tombstone) 끼니의 로컬 고아 사진을 정리한다.
    const referenced = new Set(next.meals.flatMap((m) => m.photos || []));
    const orphanIds = [...new Set(
      [...localBeforeMeals, ...cloudBeforeMeals]
        .filter((m) => m && next.deleted[m.id])
        .flatMap((m) => (Array.isArray(m.photos) ? m.photos : []))
    )].filter((id) => typeof id === 'string' && id && !referenced.has(id));
    orphanIds.forEach((id) => deletePhoto(id));

    const photosSaved = await get().uploadPhotos();
    if (get().currentUser?.uid !== currentUser.uid) return false;
    set({ syncStatus: photosSaved === false ? 'error' : cloudSaveTimer ? 'pending' : 'synced' });
    return photosSaved !== false;
  } catch (err) {
    if (get().currentUser?.uid !== currentUser.uid) return false;
    set({ syncStatus: 'error' });
    console.error('Cloud sync failed:', err);
    if (err?.code === 'invalid-argument' || String(err?.message).includes('exceeds the maximum')) {
      get().showToast('기록이 너무 많아 클라우드에 저장하지 못했어요');
    }
    return false;
  }
}

export const useAppStore = create((set, get) => ({
  // Persisted data
  appState: null,

  // UI state
  activeTab: 'today',
  today: todayKey(),
  viewedDate: todayKey(),
  editor: null,
  mealDetailId: null,
  settingsOpen: false,
  searchOpen: false,
  conditionSheet: null, // { date, selectedMood }
  toast: null,
  currentUser: null,
  syncStatus: 'idle',
  photoViewer: null, // { photos, index }

  // ── Init ──────────────────────────────────────────────
  initState() {
    const state = normalizeState(readLocal());
    const today = effectiveDateKey(state.conditionPromptHour);
    set({ appState: state, today, viewedDate: today });
  },

  // 앱을 켜둔 채 하루가 바뀌면(백그라운드 복귀 포함) 오늘 보기를 새 날짜로 옮긴다.
  refreshToday() {
    const { appState, today, viewedDate } = get();
    if (!appState) return;
    const next = effectiveDateKey(appState.conditionPromptHour);
    if (next === today) return;
    set({ today: next, viewedDate: viewedDate === today || viewedDate > next ? next : viewedDate });
  },

  // ── Persistence ───────────────────────────────────────
  saveAppState(nextState) {
    const state = nextState ?? get().appState;
    if (!writeLocal(state)) {
      get().showToast('기기 저장 공간이 부족해서 저장하지 못했어요');
      return false;
    }
    set({ appState: state });
    get()._cloudSave();
    return true;
  },

  _cloudSave() {
    if (!get().currentUser) return;
    set({ syncStatus: 'pending' });
    clearTimeout(cloudSaveTimer);
    cloudSaveTimer = setTimeout(() => get().syncCloud(), 1500);
  },

  // 대기 중인 저장이 있으면 바로 올린다(앱이 백그라운드로 갈 때).
  flushCloud() {
    if (cloudSaveTimer) get().syncCloud();
  },

  // 클라우드 문서를 읽어 로컬과 병합한 뒤 다시 쓴다. 동시 호출 시 single-flight로 직렬화하고
  // 진행 중 재요청은 완료 직후 한 번 더 실행한다.
  async syncCloud() {
    const { currentUser } = get();
    if (!currentUser) return false;
    clearTimeout(cloudSaveTimer);
    cloudSaveTimer = null;

    if (activeSync) {
      if (activeSyncUid === currentUser.uid) {
        syncAgain = true;
        return activeSync;
      }
      await activeSync.catch(() => {});
      return get().syncCloud();
    }

    activeSyncUid = currentUser.uid;
    set({ syncStatus: 'syncing' });
    activeSync = (async () => {
      let result = true;
      do {
        syncAgain = false;
        result = await runSingleSync(get, set, currentUser);
      } while (syncAgain && get().currentUser?.uid === currentUser.uid);
      return result;
    })().finally(() => {
      activeSync = null;
      activeSyncUid = null;
      syncAgain = false;
    });
    return activeSync;
  },

  // ── Photos ────────────────────────────────────────────
  // 사진 클라우드 백업은 로그인 계정(Google / Apple / Toss)만 한다(익명 계정은 제외).
  _photoUid() {
    const { currentUser } = get();
    return currentUser && !currentUser.isAnonymous ? currentUser.uid : null;
  },

  uploadPhotos() {
    const uid = get()._photoUid();
    return uid ? uploadPendingPhotos(uid, () => get().currentUser?.uid === uid ? get().appState?.meals ?? [] : []) : Promise.resolve(true);
  },

  // 기기에 없으면 클라우드 사본을 받아온다. 둘 다 없으면 null.
  async loadPhoto(id) {
    const local = await getPhoto(id);
    if (local) return local;
    const uid = get()._photoUid();
    return uid ? fetchCloudPhoto(uid, id) : null;
  },

  deletePhotos(ids) {
    ids.forEach((id) => deletePhoto(id));
    const uid = get()._photoUid();
    if (uid && ids.length) deleteCloudPhotos(uid, ids);
  },

  async setUser(user) {
    const prevUid = get().currentUser?.uid ?? null;
    const nextUid = user?.uid ?? null;
    if (prevUid !== nextUid) {
      resetPhotoCloudCache();
      resetCloudSyncCache();
    }
    set({ currentUser: toUserInfo(user), syncStatus: 'idle' });
    if (nextUid?.startsWith('toss_')) {
      try {
        getPlatform().storage.setItem(TOSS_UID_KEY, nextUid);
      } catch {
        /* ignore */
      }
    }
    if (user) await get().syncCloud();
  },

  // 토스 앱에서 연결을 끊은 계정의 기록을 기기에서 지운다. 지웠으면 true.
  // 로그인 세션이 없다는 것만으로는 지우지 않는다(일시 오류로 풀린 세션의 미동기화 기록 보호).
  async clearIfTossUnlinked() {
    const isTossUnlinked = getPlatform().auth?.isTossUnlinked;
    if (!isTossUnlinked) return false;
    const uid = auth.currentUser?.uid ?? getPlatform().storage.getItem(TOSS_UID_KEY);
    if (!uid?.startsWith('toss_')) return false;
    if (!(await isTossUnlinked())) return false;
    await get()._resetLocalSession(uid);
    if (auth.currentUser) {
      await firebaseSignOut(auth).catch((err) => console.error('로그아웃 실패:', err));
    }
    get().showToast('토스 연결이 해제되어 이 기기의 기록을 지웠어요');
    return true;
  },

  // ── Meals ─────────────────────────────────────────────
  validateMeal(meal, exceptId = null) {
    if (!MEAL_SLOTS.includes(meal.slot)) { get().showToast('올바른 끼니를 선택해주세요'); return false; }
    if (!trimMealTitle(meal.title || '')) { get().showToast('먹은 것을 입력해주세요'); return false; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(meal.date) || !Number.isFinite(dateFromKey(meal.date).getTime()) || formatDateKey(dateFromKey(meal.date)) !== meal.date || meal.date > get().today) {
      get().showToast('오늘까지의 올바른 날짜를 선택해주세요'); return false;
    }
    if (slotIsTaken(get().appState.meals, meal.slot, exceptId, meal.date)) {
      get().showToast('이 날짜에 이미 기록한 끼니예요. 다른 끼니를 선택해주세요'); return false;
    }
    return true;
  },

  addMeal(meal) {
    const { isNew: _n, ...cleanMeal } = meal;
    if (!get().validateMeal(cleanMeal)) return false;
    const { appState, saveAppState } = get();
    const next = {
      ...appState,
      meals: [...appState.meals, { ...cleanMeal, tags: tagsForSlot(cleanMeal.tags, cleanMeal.slot), updatedAt: Date.now() }],
    };
    return saveAppState(next);
  },

  updateMeal(id, updates) {
    const { appState, saveAppState } = get();
    const current = appState.meals.find((m) => m.id === id);
    if (!current) { get().showToast('이 기록을 찾을 수 없어요'); return false; }
    const { isNew: _n, ...cleanUpdates } = updates;
    const meal = { ...current, ...cleanUpdates };
    if (!get().validateMeal(meal, id)) return false;
    const next = {
      ...appState,
      meals: appState.meals.map((m) => m.id === id ? { ...meal, tags: tagsForSlot(meal.tags, meal.slot), updatedAt: Date.now() } : m),
    };
    return saveAppState(next);
  },

  deleteMeal(id) {
    const { appState, saveAppState } = get();
    const target = appState.meals.find((m) => m.id === id);
    const deletedAt = Math.max(Date.now(), (target?.updatedAt ?? 0) + 1);
    const next = {
      ...appState,
      meals: appState.meals.filter((m) => m.id !== id),
      deleted: { ...appState.deleted, [id]: deletedAt },
    };
    return saveAppState(next);
  },

  // ── Favorites ─────────────────────────────────────────
  addFavorite(fav) {
    const { appState, saveAppState } = get();
    const existing = appState.favorites.find((f) => f.fromMealId === fav.fromMealId);
    if (existing) return false;
    const now = Date.now();
    const next = { ...appState, favorites: [{ ...fav, lastUsedAt: fav.lastUsedAt ?? now, updatedAt: now }, ...appState.favorites] };
    return saveAppState(next);
  },

  touchFavorite(id) {
    const { appState, saveAppState } = get();
    if (!appState?.favorites?.some((f) => f.id === id)) return false;
    const now = Date.now();
    const next = {
      ...appState,
      favorites: appState.favorites.map((f) => (f.id === id ? { ...f, lastUsedAt: now, updatedAt: now } : f)),
    };
    return saveAppState(next);
  },

  removeFavorite(id) {
    const { appState, saveAppState } = get();
    const target = appState.favorites.find((f) => f.id === id);
    const deletedAt = Math.max(Date.now(), (target?.updatedAt ?? 0) + 1);
    const next = {
      ...appState,
      favorites: appState.favorites.filter((f) => f.id !== id),
      deleted: { ...appState.deleted, [id]: deletedAt },
    };
    return saveAppState(next);
  },

  isFavorite(mealId) {
    return get().appState?.favorites?.some((f) => f.fromMealId === mealId) ?? false;
  },

  // ── Tags ──────────────────────────────────────────────
  toggleTrackedTag(id) {
    const { appState, saveAppState } = get();
    const current = appState.trackedTags;
    let next;
    if (current.includes(id)) {
      next = current.filter((tid) => tid !== id);
    } else if (current.length < TRACKED_TAG_LIMIT) {
      next = [...current, id];
    } else {
      get().showToast(`요약 태그는 최대 ${TRACKED_TAG_LIMIT}개까지 선택할 수 있어요`);
      return;
    }
    saveAppState({ ...appState, trackedTags: next, settingsUpdatedAt: Date.now() });
  },

  // ── Daily Notes (Condition) ───────────────────────────
  saveCondition(dateKey, mood, memo) {
    const { appState, saveAppState } = get();
    const next = {
      ...appState,
      dailyNotes: { ...appState.dailyNotes, [dateKey]: { mood, memo, updatedAt: Date.now() } },
    };
    return saveAppState(next);
  },

  skipCondition() {
    const { appState, saveAppState, conditionSheet, today } = get();
    if (conditionSheet?.date === today && !saveAppState({ ...appState, lastConditionSkippedDate: today })) return false;
    set({ conditionSheet: null });
    return true;
  },

  setConditionPromptHour(hour) {
    const { appState, saveAppState } = get();
    if (!saveAppState({ ...appState, conditionPromptHour: hour, settingsUpdatedAt: Date.now() })) return false;
    get().refreshToday();
    return true;
  },

  // ── Backup / Restore ──────────────────────────────────
  exportBackup() {
    return JSON.stringify(createBackupPayload(get().appState, normalizeState), null, 2);
  },

  importBackup(rawText) {
    let imported;
    try {
      imported = parseBackupJson(rawText, normalizeState);
    } catch (err) {
      return { ok: false, mealCount: 0, noteCount: 0, error: err?.message || '백업 파일을 읽지 못했어요' };
    }
    const current = get().appState ?? normalizeState({});
    const currentDeleted = current.deleted ?? {};
    const now = Date.now();
    const restoredIds = new Set();
    const revive = (item) => {
      restoredIds.add(item.id);
      if (currentDeleted[item.id]) {
        return { ...item, updatedAt: Math.max(item.updatedAt ?? 0, (currentDeleted[item.id] ?? 0) + 1, now) };
      }
      return item;
    };
    const revivedImported = {
      ...imported,
      meals: imported.meals.map(revive),
      favorites: imported.favorites.map(revive),
      deleted: {},
    };
    const filteredDeleted = Object.fromEntries(
      Object.entries(currentDeleted).filter(([id]) => !restoredIds.has(id))
    );
    // 백업의 tombstone이 현재 기기의 기록을 지우지 않도록 제외하고 병합한다.
    const merged = mergeStates(revivedImported, { ...current, deleted: filteredDeleted });
    if (!get().saveAppState(merged)) {
      return { ok: false, mealCount: 0, noteCount: 0, error: '기기 저장 공간이 부족해서 가져오지 못했어요' };
    }
    get().refreshToday();
    return {
      ok: true,
      mealCount: imported.meals.length,
      noteCount: Object.keys(imported.dailyNotes).length,
      error: null,
    };
  },

  // ── UI Actions ────────────────────────────────────────
  setActiveTab: (tab) => set({ activeTab: tab }),
  setViewedDate: (date) => set({ viewedDate: date }),
  openEditor: (editor) => set({ editor }),
  closeEditor: () => set({ editor: null }),
  openMealDetail: (id) => set({ mealDetailId: id }),
  closeMealDetail: () => set({ mealDetailId: null }),
  openSettings: () => set({ settingsOpen: true }),
  closeSettings: () => set({ settingsOpen: false }),
  openSearch: () => set({ searchOpen: true }),
  closeSearch: () => set({ searchOpen: false }),
  openPhotoViewer: (photos, index = 0) => set({ photoViewer: { photos, index } }),
  closePhotoViewer: () => set({ photoViewer: null }),

  openConditionSheet(date, selectedMood = null) {
    const hour = get().appState?.conditionPromptHour ?? 0;
    set({ conditionSheet: { date: date ?? effectiveDateKey(hour), selectedMood } });
  },
  closeConditionSheet: () => set({ conditionSheet: null }),
  setConditionSheetMood: (mood) =>
    set((s) => ({ conditionSheet: s.conditionSheet ? { ...s.conditionSheet, selectedMood: mood } : null })),

  hasBlockingOverlay() {
    const s = get();
    return Boolean(s.editor || s.mealDetailId || s.settingsOpen || s.searchOpen || s.photoViewer || s.conditionSheet);
  },

  showToast(message) {
    set({ toast: message });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => set({ toast: null }), 3000);
  },

  // ── Auth ──────────────────────────────────────────────
  async signInWithGoogle() {
    const customGoogle = getPlatform().auth?.signInWithGoogle;
    if (customGoogle) {
      try {
        const result = await customGoogle();
        if (result?.user) {
          set({ currentUser: toUserInfo(result.user) });
          await get().syncCloud();
          get().showToast('로그인했어요');
        }
        return true;
      } catch (err) {
        if (isPopupCancelled(err)) return false;
        console.error('Google 로그인 실패:', err);
        get().showToast('로그인하지 못했어요. 잠시 후 다시 시도해주세요');
        return false;
      }
    }

    const user = auth.currentUser;
    try {
      if (user?.isAnonymous) {
        try {
          const result = await linkWithPopup(user, googleProvider);
          set({ currentUser: toUserInfo(result.user) });
          get().uploadPhotos();
        } catch (err) {
          if (err?.code === 'auth/credential-already-in-use') {
            const credential = GoogleAuthProvider.credentialFromError(err);
            if (!credential) throw err;
            await signInWithCredential(auth, credential);
          } else if (isRedirectFallback(err)) {
            await linkWithRedirect(user, googleProvider);
            return true;
          } else {
            throw err;
          }
        }
      } else {
        try {
          await signInWithPopup(auth, googleProvider);
        } catch (err) {
          if (!isRedirectFallback(err)) throw err;
          await signInWithRedirect(auth, googleProvider);
          return true;
        }
      }
      get().showToast('로그인했어요');
      return true;
    } catch (err) {
      if (isPopupCancelled(err)) return false;
      console.error('Google 로그인 실패:', err);
      get().showToast('로그인하지 못했어요. 잠시 후 다시 시도해주세요');
      return false;
    }
  },

  async signInWithApple() {
    const customApple = getPlatform().auth?.signInWithApple;
    if (customApple) {
      try {
        const result = await customApple();
        if (result?.user) {
          set({ currentUser: toUserInfo(result.user) });
          await get().syncCloud();
          get().showToast('로그인했어요');
        }
        return true;
      } catch (err) {
        if (isPopupCancelled(err)) return false;
        console.error('Apple 로그인 실패:', err);
        get().showToast('Apple 로그인하지 못했어요. 잠시 후 다시 시도해주세요');
        return false;
      }
    }

    const user = auth.currentUser;
    try {
      if (user?.isAnonymous) {
        try {
          const result = await linkWithPopup(user, appleProvider);
          set({ currentUser: toUserInfo(result.user) });
          get().uploadPhotos();
        } catch (err) {
          if (err?.code === 'auth/credential-already-in-use') {
            const credential = OAuthProvider.credentialFromError(err);
            if (!credential) throw err;
            await signInWithCredential(auth, credential);
          } else if (isRedirectFallback(err)) {
            await linkWithRedirect(user, appleProvider);
            return true;
          } else {
            throw err;
          }
        }
      } else {
        try {
          await signInWithPopup(auth, appleProvider);
        } catch (err) {
          if (!isRedirectFallback(err)) throw err;
          await signInWithRedirect(auth, appleProvider);
          return true;
        }
      }
      get().showToast('로그인했어요');
      return true;
    } catch (err) {
      if (isPopupCancelled(err)) return false;
      console.error('Apple 로그인 실패:', err);
      get().showToast('Apple 로그인하지 못했어요. 잠시 후 다시 시도해주세요');
      return false;
    }
  },

  async signInWithToss() {
    const tossAuth = getPlatform().auth?.signInWithToss;
    if (!tossAuth) {
      get().showToast('이 환경에서는 토스 로그인을 지원하지 않아요');
      return false;
    }
    try {
      const result = await tossAuth();
      const customToken = result?.customToken;
      if (!customToken) throw new Error('토스 인증 토큰을 받지 못했어요');
      const cred = await signInWithCustomToken(auth, customToken);
      if (cred?.user) {
        set({ currentUser: toUserInfo(cred.user) });
        await get().syncCloud();
      }
      get().showToast('토스로 로그인했어요');
      return true;
    } catch (err) {
      if (err?.code === 'TOSS_AUTH_CANCELLED') return false;
      console.error('토스 로그인 실패:', err);
      get().showToast(err?.message || '토스 로그인하지 못했어요. 잠시 후 다시 시도해주세요');
      return false;
    }
  },

  // 리다이렉트 로그인에서 돌아왔을 때 결과·오류를 처리한다.
  async handleRedirectResult() {
    try {
      const result = await getRedirectResult(auth);
      if (result?.user) {
        set({ currentUser: toUserInfo(result.user) });
        get().uploadPhotos();
        get().showToast('로그인했어요');
      }
    } catch (err) {
      if (err?.code === 'auth/credential-already-in-use') {
        const credential = GoogleAuthProvider.credentialFromError(err) || OAuthProvider.credentialFromError(err);
        if (credential) {
          try { await signInWithCredential(auth, credential); return; } catch { /* fall through */ }
        }
      }
      console.error('소셜 로그인 실패:', err);
      get().showToast('로그인하지 못했어요. 잠시 후 다시 시도해주세요');
    }
  },

  async _resetLocalSession(uid) {
    clearTimeout(cloudSaveTimer);
    cloudSaveTimer = null;
    clearSyncedPhotosKey(uid);
    resetPhotoCloudCache();
    resetCloudSyncCache();
    try {
      getPlatform().storage.removeItem(STORAGE_KEY);
      getPlatform().storage.removeItem(TOSS_UID_KEY);
    } catch {
      /* ignore */
    }
    await clearAllPhotos().catch(() => {});
    const empty = normalizeState({});
    const today = effectiveDateKey(empty.conditionPromptHour);
    set({
      currentUser: null,
      syncStatus: 'idle',
      appState: empty,
      today,
      viewedDate: today,
      mealDetailId: null,
      editor: null,
      searchOpen: false,
      photoViewer: null,
      conditionSheet: null,
    });
  },

  // 로그아웃하면 이 기기의 기록·사진 캐시를 비운다(클라우드에는 남아 있어 다시 로그인하면 불러온다).
  async signOut() {
    const uid = get().currentUser?.uid;
    const confirmed = await getPlatform().confirm({
      title: '로그아웃할까요?',
      message: '로그아웃하면 이 기기에서 기록이 비워져요. 다시 로그인하면 클라우드에서 불러올 수 있어요.',
      confirmLabel: '로그아웃',
      cancelLabel: '취소',
    });
    if (!confirmed) return false;
    if (!(await get().syncCloud())) {
      get().showToast('아직 저장되지 않은 기록이 있어요. 인터넷 연결을 확인한 뒤 다시 시도해주세요');
      return false;
    }
    try {
      await firebaseSignOut(auth);
    } catch (err) {
      console.error('로그아웃 실패:', err);
      get().showToast('로그아웃하지 못했어요');
      return false;
    }
    await get()._resetLocalSession(uid);
    get().showToast('로그아웃했어요');
    return true;
  },

  async _reauthenticate(user) {
    const customReauth = getPlatform().auth?.reauthenticate;
    if (customReauth) {
      const res = await customReauth(user);
      if (res?.customToken) {
        await signInWithCustomToken(auth, res.customToken);
      }
      return;
    }
    if (user.uid?.startsWith('toss_')) {
      const tossAuth = getPlatform().auth?.signInWithToss;
      if (!tossAuth) throw new Error('토스 재인증이 지원되지 않아요');
      const result = await tossAuth();
      if (!result?.customToken) throw new Error('토스 재인증 토큰을 받지 못했어요');
      await signInWithCustomToken(auth, result.customToken);
      return;
    }
    const providerIds = (user.providerData || []).map((p) => p.providerId);
    const provider = providerIds.includes('apple.com') && !providerIds.includes('google.com')
      ? appleProvider
      : googleProvider;
    await reauthenticateWithPopup(user, provider);
  },

  // 계정 영구 삭제(App Store / Google Play / 앱인토스 필수 요건).
  async deleteAccount() {
    const currentUser = get().currentUser;
    const user = auth.currentUser;
    if (!currentUser || currentUser.isAnonymous || !user) return false;

    const confirmed = await getPlatform().confirm({
      title: '계정을 삭제할까요?',
      message: '클라우드에 저장된 모든 끼니, 컨디션, 사진이 영구적으로 삭제되며 되돌릴 수 없어요.',
      confirmLabel: '영구 삭제',
      cancelLabel: '취소',
      danger: true,
    });
    if (!confirmed) return false;

    const isCancelled = (err) => isPopupCancelled(err) || err?.code === 'TOSS_AUTH_CANCELLED';
    const lastSignInMs = user.metadata?.lastSignInTime ? Date.parse(user.metadata.lastSignInTime) : 0;
    if (lastSignInMs && Date.now() - lastSignInMs > RECENT_LOGIN_MS) {
      try {
        await get()._reauthenticate(user);
      } catch (err) {
        if (isCancelled(err)) return false;
        console.error('재인증 실패:', err);
        get().showToast('본인 확인에 실패했어요. 잠시 후 다시 시도해주세요');
        return false;
      }
    }

    clearTimeout(cloudSaveTimer);
    cloudSaveTimer = null;
    try {
      await deleteAllCloudPhotos(currentUser.uid);
      await deleteAllCloudMonths(currentUser.uid);
      await deleteDoc(doc(db, 'users', currentUser.uid));
      const activeUser = auth.currentUser ?? user;
      try {
        await deleteUser(activeUser);
      } catch (err) {
        if (err?.code !== 'auth/requires-recent-login') throw err;
        await get()._reauthenticate(activeUser);
        await deleteUser(auth.currentUser ?? activeUser);
      }
    } catch (err) {
      if (isCancelled(err)) return false;
      console.error('계정 삭제 실패:', err);
      get().showToast('계정을 삭제하지 못했어요. 잠시 후 다시 시도해주세요');
      return false;
    }

    await get()._resetLocalSession(currentUser.uid);
    get().showToast('계정과 모든 기록을 삭제했어요');
    return true;
  },

  shouldShowConditionPrompt() {
    const { appState } = get();
    if (!appState) return false;
    const hasHistory =
      (appState.meals?.length ?? 0) > 0 ||
      Object.keys(appState.dailyNotes ?? {}).length > 0 ||
      appState.lastConditionSkippedDate !== null;
    if (!hasHistory) return false;
    const hour = appState.conditionPromptHour ?? 0;
    const today = effectiveDateKey(hour);
    if (appState.dailyNotes?.[today]?.mood) return false;
    if (appState.lastConditionSkippedDate === today) return false;
    return new Date().getHours() >= (appState.conditionPromptHour ?? 6);
  },
}));
