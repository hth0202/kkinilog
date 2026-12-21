import {
  collection, doc, getDoc, getDocs, runTransaction, serverTimestamp, setDoc, writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';

const MONTH_KEY_RE = /^\d{4}-\d{2}$/;
const CLOUD_SIZE_WARN = 900_000;
const BATCH_LIMIT = 400;

let v2Denied = false;

export function resetCloudSyncCache() {
  v2Denied = false;
}

function getOrCreateBucket(buckets, monthKey) {
  if (!buckets.has(monthKey)) buckets.set(monthKey, { meals: [], dailyNotes: {} });
  return buckets.get(monthKey);
}

export function splitStateForV2(state = {}) {
  const buckets = new Map();
  const unbucketedMeals = [];
  const unbucketedNotes = {};

  for (const meal of Array.isArray(state.meals) ? state.meals : []) {
    const ym = typeof meal?.date === 'string' ? meal.date.slice(0, 7) : '';
    if (MONTH_KEY_RE.test(ym)) {
      getOrCreateBucket(buckets, ym).meals.push(meal);
    } else {
      unbucketedMeals.push(meal);
    }
  }

  for (const [dateKey, note] of Object.entries(state.dailyNotes || {})) {
    const ym = typeof dateKey === 'string' ? dateKey.slice(0, 7) : '';
    if (MONTH_KEY_RE.test(ym)) {
      getOrCreateBucket(buckets, ym).dailyNotes[dateKey] = note;
    } else {
      unbucketedNotes[dateKey] = note;
    }
  }

  const meta = {
    selectedTags: state.selectedTags,
    trackedTags: state.trackedTags,
    favorites: state.favorites,
    conditionPromptHour: state.conditionPromptHour,
    lastConditionSkippedDate: state.lastConditionSkippedDate,
    settingsVersion: state.settingsVersion,
    settingsUpdatedAt: state.settingsUpdatedAt,
    deleted: state.deleted,
  };
  if (unbucketedMeals.length) meta.unbucketedMeals = unbucketedMeals;
  if (Object.keys(unbucketedNotes).length) meta.unbucketedNotes = unbucketedNotes;

  const monthKeys = [...buckets.keys()].sort();
  const monthPayloads = new Map();
  for (const ym of monthKeys) {
    monthPayloads.set(ym, JSON.stringify(buckets.get(ym)));
  }

  return {
    metaJson: JSON.stringify(meta),
    monthKeys,
    monthPayloads,
  };
}

export function assembleStateFromV2(metaDocData, monthDocDatas, normalizeFn) {
  const parse = (json) => {
    try {
      const parsed = JSON.parse(json || '{}');
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  };
  const meta = parse(metaDocData?.meta);
  const meals = Array.isArray(meta.unbucketedMeals) ? [...meta.unbucketedMeals] : [];
  const dailyNotes = meta.unbucketedNotes && typeof meta.unbucketedNotes === 'object'
    ? { ...meta.unbucketedNotes }
    : {};

  for (const monthDoc of monthDocDatas || []) {
    const data = parse(monthDoc?.payload);
    if (Array.isArray(data.meals)) meals.push(...data.meals);
    if (data.dailyNotes && typeof data.dailyNotes === 'object' && !Array.isArray(data.dailyNotes)) {
      Object.assign(dailyNotes, data.dailyNotes);
    }
  }

  const { unbucketedMeals: _m, unbucketedNotes: _n, ...restMeta } = meta;
  return normalizeFn({ ...restMeta, meals, dailyNotes });
}

async function commitMonthOps(uid, ops) {
  for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    for (const op of ops.slice(i, i + BATCH_LIMIT)) {
      const ref = doc(db, 'users', uid, 'months', op.month);
      if (op.type === 'delete') {
        batch.delete(ref);
      } else {
        if (op.payload.length > CLOUD_SIZE_WARN) console.warn(`Cloud month ${op.month} is ${op.payload.length} bytes`);
        batch.set(ref, { month: op.month, payload: op.payload, updatedAt: serverTimestamp() });
      }
    }
    await batch.commit();
  }
}

async function syncV1Fallback({ userRef, getLocalState, mergeStates, safeParseJson }) {
  let cloudBeforeMeals = [];
  const merged = await runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef);
    const cloudJson = snap.exists() ? snap.data().state || '{}' : '{}';
    const cloudObj = safeParseJson(cloudJson, 'Cloud state');
    cloudBeforeMeals = Array.isArray(cloudObj.meals) ? cloudObj.meals : [];
    const next = mergeStates(cloudObj, getLocalState());
    const json = JSON.stringify(next);
    if (json !== cloudJson) {
      if (json.length > CLOUD_SIZE_WARN) console.warn(`Cloud state is ${json.length} bytes`);
      tx.set(userRef, { state: json, updatedAt: serverTimestamp() });
    }
    return next;
  });
  return { merged, cloudBeforeMeals };
}

export async function syncStateToCloud({ uid, getLocalState, normalizeState, mergeStates, safeParseJson }) {
  const env = import.meta.env ?? {};
  const userRef = doc(db, 'users', uid);
  const preferV2 = env.VITE_CLOUD_SCHEMA !== 'v1' && !v2Denied;

  if (!preferV2) {
    return syncV1Fallback({ userRef, getLocalState, mergeStates, safeParseJson });
  }

  const snap = await getDoc(userRef);
  const rootData = snap.exists() ? snap.data() : null;

  // Branch A: 이미 v2 월별 분할 문서 구조
  if (rootData?.schemaVersion === 2) {
    const monthsSnap = await getDocs(collection(db, 'users', uid, 'months'));
    const existingPayloads = new Map();
    const monthDatas = [];
    monthsSnap.docs.forEach((d) => {
      const data = d.data() || {};
      existingPayloads.set(d.id, typeof data.payload === 'string' ? data.payload : '{}');
      monthDatas.push(data);
    });

    const cloud = assembleStateFromV2(rootData, monthDatas, normalizeState);
    const cloudBeforeMeals = cloud.meals;
    const next = mergeStates(cloud, getLocalState());
    const { metaJson, monthKeys, monthPayloads } = splitStateForV2(next);

    const ops = [];
    for (const [ym, payload] of monthPayloads.entries()) {
      if (existingPayloads.get(ym) !== payload) ops.push({ type: 'set', month: ym, payload });
    }
    for (const existingYm of existingPayloads.keys()) {
      if (!monthPayloads.has(existingYm)) ops.push({ type: 'delete', month: existingYm });
    }
    if (ops.length) await commitMonthOps(uid, ops);

    const metaChanged =
      metaJson !== (rootData.meta || '') ||
      JSON.stringify(monthKeys) !== JSON.stringify(rootData.months || []);
    if (metaChanged) {
      await setDoc(userRef, {
        schemaVersion: 2,
        meta: metaJson,
        months: monthKeys,
        updatedAt: serverTimestamp(),
      });
    }
    return { merged: next, cloudBeforeMeals };
  }

  // Branch B: 신규 계정 또는 legacy v1 → v2 무손실 자동 마이그레이션 시도
  const cloudJson = rootData?.state || '{}';
  const cloudObj = safeParseJson(cloudJson, 'Cloud state');
  const cloudBeforeMeals = Array.isArray(cloudObj.meals) ? cloudObj.meals : [];
  const next = mergeStates(cloudObj, getLocalState());
  const { metaJson, monthKeys, monthPayloads } = splitStateForV2(next);

  try {
    const ops = [...monthPayloads.entries()].map(([month, payload]) => ({ type: 'set', month, payload }));
    if (ops.length) await commitMonthOps(uid, ops);
    await setDoc(userRef, {
      schemaVersion: 2,
      meta: metaJson,
      months: monthKeys,
      updatedAt: serverTimestamp(),
    });
    return { merged: next, cloudBeforeMeals };
  } catch (err) {
    if (err?.code === 'permission-denied') {
      v2Denied = true;
      return syncV1Fallback({ userRef, getLocalState, mergeStates, safeParseJson });
    }
    throw err;
  }
}

export async function deleteAllCloudMonths(uid) {
  try {
    const snap = await getDocs(collection(db, 'users', uid, 'months'));
    const docs = snap.docs;
    for (let i = 0; i < docs.length; i += BATCH_LIMIT) {
      const batch = writeBatch(db);
      docs.slice(i, i + BATCH_LIMIT).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  } catch (err) {
    if (err?.code === 'permission-denied') return;
    throw err;
  }
}
