// Run: npm test (or node scripts/ux-regression.mjs). Firebase is mocked; no account or cloud writes.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const reportError = console.error.bind(console);
console.error = (message, err) => reportError(`${message}${err ? ` ${err.message}` : ''}`);

const root = fileURLToPath(new URL('../', import.meta.url));
const result = await build({
  stdin: {
    contents: `export * from './packages/core/src/index.js';
      export { uploadPendingPhotos, fetchCloudPhoto } from './packages/core/src/sync/photoCloud.js';
      export { Bytes } from 'firebase/firestore';`,
    resolveDir: root,
  },
  bundle: true, platform: 'node', format: 'esm', write: false,
  plugins: [{ name: 'offline-firebase', setup(build) {
    build.onResolve({ filter: /^(firebase\/|.*\/firebase$)/ }, ({ path }) => ({ path, namespace: 'mock' }));
    build.onLoad({ filter: /.*/, namespace: 'mock' }, ({ path }) => ({ contents:
      path === 'firebase/firestore'
        ? `export const doc = (...args) => args;
           export const collection = (...args) => args;
           export const serverTimestamp = () => null;
           export const runTransaction = (...args) => globalThis.cloudTransaction(...args);
           export const getDoc = async (...args) => globalThis.mockGetDoc ? globalThis.mockGetDoc(...args) : ({ exists: () => false, data: () => ({}) });
           export const setDoc = async (...args) => globalThis.mockSetDoc?.(...args);
           export const deleteDoc = async (...args) => globalThis.mockDeleteDoc?.(...args);
           export const getDocs = async (...args) => globalThis.mockGetDocs ? globalThis.mockGetDocs(...args) : ({ docs: [] });
           export const writeBatch = () => globalThis.mockWriteBatch ? globalThis.mockWriteBatch() : ({ set() {}, delete() {}, commit: async () => {} });
           export class Bytes { constructor(x) { this._bytes = x; } static fromUint8Array(x) { return new Bytes(x); } toUint8Array() { return this._bytes; } }`
        : path === 'firebase/storage'
          ? `export const ref = (...args) => args;
             export const uploadBytes = async (...args) => globalThis.mockStorageUpload?.(...args);
             export const getBytes = async (...args) => { if (globalThis.mockStorageGetBytes) return globalThis.mockStorageGetBytes(...args); const e = new Error('not found'); e.code = 'storage/object-not-found'; throw e; };
             export const getMetadata = async (...args) => globalThis.mockStorageGetMeta ? globalThis.mockStorageGetMeta(...args) : ({ contentType: 'image/webp' });
             export const deleteObject = async (...args) => globalThis.mockStorageDelete?.(...args);
             export const listAll = async (...args) => globalThis.mockStorageListAll ? globalThis.mockStorageListAll(...args) : ({ items: [] });`
          : path === 'firebase/auth'
            ? `export class GoogleAuthProvider { static credentialFromError() { return null; } }
               export class OAuthProvider { constructor() {} addScope() {} setCustomParameters() {} static credentialFromError(err) { return globalThis.mockAppleCredentialFromError?.(err) ?? null; } }
               export const getRedirectResult = async () => null;
               export const linkWithPopup = async (...args) => { if (globalThis.mockLinkWithPopup) return globalThis.mockLinkWithPopup(...args); };
               export const linkWithRedirect = async () => {};
               export const reauthenticateWithPopup = async (...args) => globalThis.mockReauth?.(...args);
               export const signInWithCredential = async (...args) => globalThis.mockSignInWithCredential?.(...args);
               export const signInWithCustomToken = async (...args) => globalThis.mockCustomTokenSignIn ? globalThis.mockCustomTokenSignIn(...args) : ({ user: { uid: 'toss_1', isAnonymous: false } });
               export const signInWithPopup = async (...args) => { if (globalThis.mockSignInWithPopup) return globalThis.mockSignInWithPopup(...args); };
               export const signInWithRedirect = async () => {};
               export const signOut = async () => {};
               export const deleteUser = async (...args) => globalThis.mockDeleteUser?.(...args);`
            : `export const db = {};
               export const storage = {};
               export const auth = { get currentUser() { return globalThis.mockAuthUser ?? null; } };
               export const googleProvider = {};
               export const appleProvider = {};`,
    }));
  } }],
});
const {
  useAppStore, normalizeState, configurePlatform, STORAGE_KEY, TOSS_UID_KEY,
  splitStateForV2, assembleStateFromV2, resetCloudSyncCache, resetPhotoCloudCache,
  DEFAULT_TAGS, findPattern, findChange, summaryInsight, addDays, effectiveDateKey, summaryTagCounts, applyFavoriteToDraft, searchMealsByDate, tagsForSlot, applyTagToggle, migrateSpeed, todayInsight, flowInsight, getWeekHighlights, josa, sortMealsForDisplay,
  fetchCloudPhoto, Bytes,
} = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);

const stored = new Map();
let failStorage = false;
globalThis.localStorage = {
  getItem: key => stored.get(key) ?? null,
  setItem: (key, value) => { if (failStorage) throw new Error('quota'); stored.set(key, value); },
  removeItem: key => stored.delete(key),
};
const get = useAppStore.getState;
const meal = (id = 'meal', extra = {}) => ({
  id, date: '2026-09-27', slot: '점심', title: '밥', tags: [],
  photos: [], fullness: '적당함', carbs: '보통', speed: '모르겠음', memo: '', createdAt: 1, ...extra,
});
function resetMocks() {
  globalThis.mockGetDoc = null;
  globalThis.mockSetDoc = null;
  globalThis.mockDeleteDoc = null;
  globalThis.mockGetDocs = null;
  globalThis.mockWriteBatch = null;
  globalThis.mockStorageUpload = null;
  globalThis.mockStorageGetBytes = null;
  globalThis.mockStorageGetMeta = null;
  globalThis.mockStorageDelete = null;
  globalThis.mockStorageListAll = null;
  globalThis.mockCustomTokenSignIn = null;
  globalThis.mockReauth = null;
  globalThis.mockDeleteUser = null;
  globalThis.mockAuthUser = null;
  globalThis.mockAppleCredentialFromError = null;
  globalThis.mockSignInWithCredential = null;
  globalThis.mockLinkWithPopup = null;
  globalThis.mockSignInWithPopup = null;
  globalThis.cloudTransaction = async () => get().appState;
  resetCloudSyncCache();
  resetPhotoCloudCache();
}
function reset(extra = {}) {
  failStorage = false;
  resetMocks();
  stored.set(STORAGE_KEY, JSON.stringify({
    meals: [meal()], favorites: [{ id: 'favorite', fromMealId: 'meal', title: '밥', slot: '점심', lastUsedAt: 1 }],
    trackedTags: [], dailyNotes: {}, conditionPromptHour: 0, ...extra,
  }));
  useAppStore.setState({ currentUser: null, conditionSheet: null, syncStatus: 'idle' });
  get().initState();
}
let failures = 0;
async function check(name, run) {
  try { await run(); console.log(`PASS ${name}`); }
  catch (err) { failures++; console.error(`FAIL ${name}: ${err.message}`); }
}

// Existing 17 regression checks
for (const [name, change] of [
  ['add', () => get().addMeal(meal('new', { slot: '간식' }))],
  ['update', () => get().updateMeal('meal', { title: '수정' })],
  ['delete', () => get().deleteMeal('meal')],
  ['favorite', () => get().addFavorite({ id: 'new-fav', fromMealId: 'other' })],
  ['remove favorite', () => get().removeFavorite('favorite')],
  ['condition', () => get().saveCondition('2026-09-27', 'good', '메모')],
]) await check(`storage failure preserves ${name}`, () => {
  reset(); const before = get().appState; failStorage = true;
  assert.equal(change(), false); assert.equal(get().appState, before);
  assert.match(get().toast, /저장하지 못/);
});
await check('empty tracked tags survives reload', () => { reset(); assert.deepEqual(get().appState.trackedTags, []); });
await check('past condition skip leaves today unchanged', () => {
  reset(); get().openConditionSheet('2000-01-01'); get().skipCondition();
  assert.equal(get().appState.lastConditionSkippedDate, null); assert.equal(get().conditionSheet, null);
});
await check('slot rules remove hidden tags, keep alcohol for drinks', () => {
  assert.deepEqual(tagsForSlot(['flour', 'delivery', 'caffeine', 'alcohol'], '음료'), ['caffeine', 'alcohol']);
});
await check('comfortable conflicts with discomfort, discomfort can coexist', () => {
  assert.deepEqual(applyTagToggle(['comfortable'], 'heartburn'), ['heartburn']);
  assert.deepEqual(applyTagToggle(['heartburn', 'stomachache'], 'comfortable'), ['comfortable']);
  assert.deepEqual(applyTagToggle(['bloat'], 'heartburn'), ['bloat', 'heartburn']);
});
await check('existing speed migrates to continuous range', () => assert.equal(migrateSpeed('30-50분 이내'), '20분 초과~1시간 미만'));
await check('carbs none never claims carbohydrate balance', () => {
  assert.doesNotMatch(todayInsight([meal('m', { carbs: '없음', fullness: '가볍게 먹음', tags: ['veg', 'protein'] })], { veg: 1, protein: 1 }), /탄수화물까지/);
});
await check('weekly copy reports real counts and selected period', () => {
  const week = Array.from({ length: 21 }, (_, i) => meal(String(i), { fullness: '가볍게 먹음', speed: i < 5 ? '20분 이내' : '모르겠음' }));
  assert.doesNotMatch(flowInsight(week, {}, 0, '지난주'), /거의 매 끼니|이번 주/);
  assert.doesNotMatch(flowInsight(week.map(m => ({ ...m, speed: '모르겠음' })), { delivery: 5 }), /대부분|배달이/);
  assert.doesNotMatch(getWeekHighlights(week, {}, 0, '지난주').map(h => h.text).join(' '), /모두|이번 주/);
});
await check('weekly insight shows findings and advice or short guidance', () => {
  const neutral = Array.from({ length: 26 }, (_, i) => meal(String(i), { fullness: '가볍게 먹음' }));
  for (const meals of [[], [meal()], [meal('drink', { slot: '음료' })], neutral]) {
    assert.equal(flowInsight(meals, {}, 0, '이번 주', []), meals.length ? '아직 눈에 띄는 식습관 특징은 없어요' : '이번 주 기록이 없어요');
  }
  const fast = neutral.slice(0, 3).map(m => ({ ...m, speed: '20분 이내' }));
  assert.match(flowInsight(fast, {}), /3끼.*천천히/);
  const past = flowInsight(fast, {}, 0, '지난주');
  assert.match(past, /지난주.*3끼.*천천히/);
  assert.doesNotMatch(past, /이번 주|다음 주/);
  assert.match(flowInsight(neutral, { veg: 5, protein: 6 }), /채소를 5번, 단백질을 6번.*함께 챙겨봐요/);
  assert.match(flowInsight(neutral.slice(0, 4).map(m => ({ ...m, fullness: '적당함' })), {}, 0, '지난주'), /4번.*앞으로도.*살펴봐요/);
  assert.match(flowInsight([meal()], { sweet: 2 }, 0, '지난주'), /지난주.*앞으로는 조금 줄여봐요/);
});
await check('duplicate main meal cannot be saved', () => {
  reset(); assert.equal(get().addMeal(meal('duplicate')), false); assert.equal(get().appState.meals.length, 1);
});
await check('invalid and future dates cannot be saved', () => {
  reset(); assert.equal(get().addMeal(meal('bad', { date: '2026-02-30' })), false);
  assert.equal(get().addMeal(meal('future', { date: '2999-01-01' })), false);
});
await check('successful save persists before success, filters tags', () => {
  reset(); assert.equal(get().addMeal(meal('drink', { slot: '음료', tags: ['flour', 'water'] })), true);
  assert.deepEqual(JSON.parse(stored.get(STORAGE_KEY)).meals.at(-1).tags, ['water']);
});
await check('cloud status exposes success and failure', async () => {
  reset(); useAppStore.setState({ currentUser: { uid: 'offline-test', isAnonymous: true } });
  globalThis.mockGetDoc = async () => { throw new Error('offline'); };
  assert.equal(await get().syncCloud(), false); assert.equal(get().syncStatus, 'error');
  globalThis.mockGetDoc = async () => ({ exists: () => false, data: () => ({}) });
  assert.equal(await get().syncCloud(), true); assert.equal(get().syncStatus, 'synced');
});

// Phase 1 checks
await check('syncCloud single-flight serializes concurrent calls and reruns on queued change', async () => {
  reset();
  useAppStore.setState({ currentUser: { uid: 'sf-test', isAnonymous: true } });
  let running = 0;
  let maxRunning = 0;
  let calls = 0;
  let releaseFirst;
  const firstStarted = new Promise((r) => { releaseFirst = r; });
  globalThis.mockGetDoc = async () => {
    calls++;
    running++;
    maxRunning = Math.max(maxRunning, running);
    if (calls === 1) {
      await new Promise((resolve) => setTimeout(() => { releaseFirst(); resolve(); }, 30));
    }
    running--;
    return { exists: () => false, data: () => ({}) };
  };
  const p1 = get().syncCloud();
  const p2 = get().syncCloud();
  await firstStarted;
  await Promise.all([p1, p2]);
  assert.equal(maxRunning, 1);
  assert.equal(calls, 2);
});

await check('isNew flag is stripped in addMeal and normalizeState', () => {
  reset();
  assert.equal(get().addMeal(meal('fresh', { slot: '아침', isNew: true })), true);
  const savedMeal = JSON.parse(stored.get(STORAGE_KEY)).meals.find((m) => m.id === 'fresh');
  assert.equal('isNew' in savedMeal, false);
  const normalized = normalizeState({ meals: [meal('legacy', { isNew: true })] });
  assert.equal('isNew' in normalized.meals[0], false);
  assert.equal(normalized.meals[0].mealTime, '');
});

await check('touchFavorite updates lastUsedAt', () => {
  reset();
  const before = get().appState.favorites[0].lastUsedAt;
  assert.equal(get().touchFavorite('favorite'), true);
  const after = get().appState.favorites[0].lastUsedAt;
  assert.ok(after > before);
  assert.equal(get().touchFavorite('missing'), false);
});

await check('josa handles parentheses, non-hangul suffix, and rieul batchim', () => {
  assert.equal(josa('당(설탕)', '이/가'), '이');
  assert.equal(josa('나트륨(염분)', '이/가'), '이');
  assert.equal(josa('음료(차)', '이/가'), '가');
  assert.equal(josa('물', '으로/로'), '로');
  assert.equal(josa('밥', '으로/로'), '으로');
  assert.equal(josa('감자', '으로/로'), '로');
});

await check('backup export/import merges safely and rejects malformed JSON', () => {
  reset({ meals: [meal('local-1', { slot: '아침', title: '토스트' })] });
  const exported = get().exportBackup();
  const parsed = JSON.parse(exported);
  assert.equal(parsed.app, 'kkinilog');
  assert.equal(parsed.backupVersion, 1);

  reset({ meals: [meal('current-1', { slot: '점심', title: '비빔밥' })] });
  const imported = get().importBackup(exported);
  assert.equal(imported.ok, true);
  assert.equal(imported.mealCount, 1);
  assert.equal(get().appState.meals.length, 2);

  const badJson = get().importBackup('{broken');
  assert.equal(badJson.ok, false);
  assert.match(badJson.error, /JSON/);

  const wrongShape = get().importBackup(JSON.stringify({ hello: 'world' }));
  assert.equal(wrongShape.ok, false);
  assert.match(wrongShape.error, /백업 형식/);
});

await check('deleteAccount respects cancel and wipes cloud + local on confirm', async () => {
  reset({ meals: [meal('m1')] });
  const user = { uid: 'del-uid', isAnonymous: false, displayName: 'Tester', metadata: { lastSignInTime: new Date().toISOString() } };
  useAppStore.setState({ currentUser: { uid: user.uid, isAnonymous: false, displayName: user.displayName } });
  globalThis.mockAuthUser = user;
  stored.set(`kkinilog-photos-synced-${user.uid}`, JSON.stringify(['p1']));

  const deletedDocs = [];
  const batchDeleted = [];
  let deletedAuthUser = null;
  globalThis.mockDeleteDoc = (ref) => deletedDocs.push(ref);
  globalThis.mockGetDocs = async () => ({ docs: [{ ref: 'users/del-uid/photos/p1' }] });
  globalThis.mockWriteBatch = () => ({ delete: (r) => batchDeleted.push(r), set() {}, commit: async () => {} });
  globalThis.mockDeleteUser = (u) => { deletedAuthUser = u.uid; };

  configurePlatform({ confirm: async () => false });
  assert.equal(await get().deleteAccount(), false);
  assert.equal(deletedAuthUser, null);
  assert.equal(get().appState.meals.length, 1);

  configurePlatform({ confirm: async () => true });
  assert.equal(await get().deleteAccount(), true);
  assert.ok(batchDeleted.includes('users/del-uid/photos/p1'));
  assert.equal(deletedDocs.length, 1);
  assert.equal(deletedAuthUser, 'del-uid');
  assert.equal(get().currentUser, null);
  assert.equal(get().appState.meals.length, 0);
  assert.equal(stored.get(STORAGE_KEY), undefined);
  assert.equal(stored.get(`kkinilog-photos-synced-${user.uid}`), undefined);
  globalThis.mockAuthUser = null;
});

await check('shouldShowConditionPrompt skips brand-new empty state and shows after history', () => {
  reset({ meals: [], dailyNotes: {}, lastConditionSkippedDate: null, conditionPromptHour: 0 });
  assert.equal(get().shouldShowConditionPrompt(), false);
  assert.equal(get().addMeal(meal('first')), true);
  assert.equal(get().shouldShowConditionPrompt(), true);
});

// Phase 2 & 3 checks
await check('splitStateForV2 and assembleStateFromV2 round-trip losslessly', () => {
  const original = normalizeState({
    meals: [
      meal('aug', { date: '2026-08-15', title: '냉면' }),
      meal('sep', { date: '2026-09-27', title: '우동' }),
      meal('bad', { date: 'legacy-date', title: '레거시' }),
    ],
    dailyNotes: {
      '2026-08-15': { mood: 'good', memo: '좋음', updatedAt: 10 },
      '2026-09-27': { mood: 'ok', memo: '보통', updatedAt: 20 },
    },
    trackedTags: ['veg'],
  });
  const { metaJson, monthKeys, monthPayloads } = splitStateForV2(original);
  assert.deepEqual(monthKeys, ['2026-08', '2026-09']);
  const monthDatas = monthKeys.map((k) => ({ month: k, payload: monthPayloads.get(k) }));
  const restored = assembleStateFromV2({ meta: metaJson }, monthDatas, normalizeState);
  assert.equal(restored.meals.length, 3);
  assert.deepEqual(restored.meals.map((m) => m.id).sort(), ['aug', 'bad', 'sep']);
  assert.equal(restored.dailyNotes['2026-08-15'].memo, '좋음');
  assert.deepEqual(restored.trackedTags, ['veg']);
});

await check('v1 state auto-migrates to v2 and falls back cleanly on permission-denied', async () => {
  reset({ meals: [meal('local-m', { date: '2026-10-01', slot: '아침', title: '사과' })] });
  useAppStore.setState({ currentUser: { uid: 'mig-uid', isAnonymous: true } });

  const writtenMonths = [];
  let rootWrite = null;
  globalThis.mockGetDoc = async () => ({
    exists: () => true,
    data: () => ({ state: JSON.stringify(normalizeState({ meals: [meal('cloud-v1', { date: '2026-09-10', title: '김밥' })] })) }),
  });
  globalThis.mockWriteBatch = () => ({
    set: (ref, data) => writtenMonths.push({ ref, data }),
    delete() {},
    commit: async () => {},
  });
  globalThis.mockSetDoc = async (_ref, data) => { rootWrite = data; };

  assert.equal(await get().syncCloud(), true);
  assert.equal(rootWrite.schemaVersion, 2);
  assert.deepEqual(rootWrite.months, ['2026-09', '2026-10']);
  assert.equal(writtenMonths.length, 2);

  // permission-denied fallback to v1 transaction
  resetCloudSyncCache();
  let v1Called = false;
  globalThis.mockWriteBatch = () => ({
    set() {},
    delete() {},
    commit: async () => {
      const err = new Error('denied');
      err.code = 'permission-denied';
      throw err;
    },
  });
  globalThis.cloudTransaction = async () => {
    v1Called = true;
    return get().appState;
  };
  assert.equal(await get().syncCloud(), true);
  assert.equal(v1Called, true);
});

await check('fetchCloudPhoto falls back to legacy Firestore on Storage object-not-found or unauthorized', async () => {
  reset();
  const sampleBytes = new Uint8Array([1, 2, 3, 4]);
  // object-not-found -> legacy Firestore read
  globalThis.mockGetDoc = async () => ({
    exists: () => true,
    data: () => ({ data: Bytes.fromUint8Array(sampleBytes), type: 'image/webp' }),
  });
  const fromLegacy = await fetchCloudPhoto('u1', 'legacy-photo-1');
  assert.ok(fromLegacy && fromLegacy.startsWith('data:image/webp;base64,'));

  // storage unauthorized -> disables Storage and still reads Firestore
  resetPhotoCloudCache();
  globalThis.mockStorageGetBytes = async () => {
    const err = new Error('unauth');
    err.code = 'storage/unauthorized';
    throw err;
  };
  const fromFallback = await fetchCloudPhoto('u1', 'legacy-photo-2');
  assert.ok(fromFallback && fromFallback.startsWith('data:image/webp;base64,'));
});

await check('signInWithToss and signInWithApple delegate to platform auth adapters', async () => {
  reset();
  let customTokenSeen = null;
  globalThis.mockCustomTokenSignIn = async (_auth, token) => {
    customTokenSeen = token;
    return { user: { uid: 'toss_42', isAnonymous: false, displayName: 'Toss' } };
  };
  configurePlatform({
    auth: {
      signInWithToss: async () => ({ customToken: 'ct-xyz' }),
      signInWithApple: async () => ({ user: { uid: 'apple_9', isAnonymous: false, displayName: 'Apple' } }),
    },
  });
  assert.equal(await get().signInWithToss(), true);
  assert.equal(customTokenSeen, 'ct-xyz');
  assert.equal(get().currentUser.uid, 'toss_42');

  assert.equal(await get().signInWithApple(), true);
  assert.equal(get().currentUser.uid, 'apple_9');
});

await check('deleteAccount for Toss user reauthenticates before deleting cloud data', async () => {
  reset({ meals: [meal('t1')] });
  const staleTime = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const user = { uid: 'toss_99', isAnonymous: false, displayName: 'Toss', metadata: { lastSignInTime: staleTime } };
  useAppStore.setState({ currentUser: { uid: user.uid, isAnonymous: false, displayName: user.displayName } });
  globalThis.mockAuthUser = user;

  const events = [];
  let failTossAuth = true;
  configurePlatform({
    confirm: async () => true,
    auth: {
      signInWithToss: async () => {
        events.push('toss_reauth');
        if (failTossAuth) {
          const err = new Error('cancelled');
          err.code = 'TOSS_AUTH_CANCELLED';
          throw err;
        }
        return { customToken: 'fresh-ct' };
      },
    },
  });
  globalThis.mockCustomTokenSignIn = async (_auth, token) => {
    events.push(`signInWithCustomToken:${token}`);
    const refreshed = { ...user, metadata: { lastSignInTime: new Date().toISOString() } };
    globalThis.mockAuthUser = refreshed;
    return { user: refreshed };
  };
  globalThis.mockDeleteDoc = () => events.push('deleteDoc');
  globalThis.mockDeleteUser = () => events.push('deleteUser');

  // Cancelled reauth must NOT wipe cloud data
  assert.equal(await get().deleteAccount(), false);
  assert.deepEqual(events, ['toss_reauth']);

  // Successful reauth happens BEFORE deleteDoc and deleteUser
  events.length = 0;
  failTossAuth = false;
  assert.equal(await get().deleteAccount(), true);
  assert.deepEqual(events, ['toss_reauth', 'signInWithCustomToken:fresh-ct', 'deleteDoc', 'deleteUser']);
});

await check('importBackup restores deleted meal and survives cloud tombstone merge', async () => {
  reset({ meals: [meal('keep-me', { date: '2026-09-27', slot: '아침', title: '토스트', updatedAt: 100 })] });
  const backupJson = get().exportBackup();

  assert.equal(get().deleteMeal('keep-me'), true);
  assert.equal(get().appState.meals.length, 0);
  const oldTombstone = get().appState.deleted['keep-me'];
  assert.ok(oldTombstone > 0);

  const res = get().importBackup(backupJson);
  assert.equal(res.ok, true);
  assert.equal(res.mealCount, 1);
  assert.equal(get().appState.meals.length, 1);
  assert.equal(get().appState.deleted['keep-me'], undefined);

  // Subsequent cloud sync where cloud still has the older tombstone must keep the restored meal
  useAppStore.setState({ currentUser: { uid: 'restore-uid', isAnonymous: true } });
  globalThis.mockGetDoc = async () => ({
    exists: () => true,
    data: () => ({
      state: JSON.stringify(normalizeState({ meals: [], deleted: { 'keep-me': oldTombstone } })),
    }),
  });
  assert.equal(await get().syncCloud(), true);
  assert.equal(get().appState.meals.length, 1);
  assert.equal(get().appState.meals[0].id, 'keep-me');
});

await check('signInWithApple recovers from credential-already-in-use via OAuthProvider.credentialFromError', async () => {
  reset();
  configurePlatform({ auth: { signInWithApple: null, signInWithGoogle: null, signInWithToss: null, reauthenticate: null } });
  globalThis.mockAuthUser = { uid: 'anon_1', isAnonymous: true };
  let signedInCred = null;
  globalThis.mockLinkWithPopup = async () => {
    const err = new Error('in use');
    err.code = 'auth/credential-already-in-use';
    throw err;
  };
  globalThis.mockAppleCredentialFromError = () => ({ providerId: 'apple.com', idToken: 'tok-1' });
  globalThis.mockSignInWithCredential = async (_auth, cred) => {
    signedInCred = cred;
  };
  assert.equal(await get().signInWithApple(), true);
  assert.deepEqual(signedInCred, { providerId: 'apple.com', idToken: 'tok-1' });
});

await check('insights never contradict what was logged', () => {
  const day = [meal('a', { tags: ['comfortable'] }), meal('b', { tags: ['stomachache'] })];
  assert.match(todayInsight(day, { comfortable: 1, stomachache: 1 }), /배아픔/);
  const week = Array.from({ length: 5 }, (_, i) => meal(`w${i}`, { fullness: '가볍게 먹음' }));
  assert.doesNotMatch(flowInsight(week, { veg: 5 }, 0, '이번 주', ['veg']), /단백질/);
});

await check('insight tiers: symptoms first, chosen tags beat the default fullness', () => {
  const food = (id, tags = [], extra = {}) => meal(id, { tags, ...extra });
  const count = (meals) => meals.reduce((acc, m) => { m.tags.forEach((t) => { acc[t] = (acc[t] || 0) + 1; }); return acc; }, {});
  const today = (...meals) => todayInsight(meals, count(meals));
  const week = (n, tagsAt, extra) => {
    const meals = Array.from({ length: n }, (_, i) => food(`w${i}`, tagsAt(i), extra));
    return [meals, count(meals)];
  };

  assert.match(today(food('d', ['heartburn'], { slot: '음료' })), /속쓰림/);
  assert.match(today(food('d', [], { slot: '음료' })), /음료를 1번/);
  assert.match(today(food('a', ['veg', 'protein']), food('b'), food('c')), /채소와 단백질을 모두/);
  assert.match(today(food('a', ['comfortable'])), /속이 편했던 기록과 포만감/);
  assert.match(today(food('a', ['alcohol', 'late', 'fried'])), /술을 마신/);

  assert.match(flowInsight(...week(9, (i) => [...(i < 5 ? ['veg'] : []), ...(i < 4 ? ['protein'] : [])])), /채소를 5번, 단백질을 4번/);
  assert.match(flowInsight(...week(12, (i) => [...(i < 2 ? ['bloat'] : []), ...(i < 11 ? ['delivery'] : [])])), /더부룩함/);
  assert.match(flowInsight(...week(8, (i) => (i < 5 ? ['flour'] : []))), /밀가루/);
  for (const id of ['stomachache', 'sleepy', 'bloat', 'heartburn']) {
    assert.doesNotMatch(flowInsight(...week(5, () => [id])), /줄여봐요/);
  }
  assert.match(flowInsight(...week(2, () => ['caffeine'], { slot: '음료' })), /카페인이 있는 음료를 2번/);

  const busy = getWeekHighlights(...week(12, (i) => [i < 4 ? 'heartburn' : 'comfortable', 'veg', 'protein', 'home']), 0);
  assert.equal(busy.length, 4);
  assert.ok(busy.some((h) => h.type === 'watch' && /속쓰림/.test(h.text)));
});

await check('snacks follow the eaten time, or entry order when no time is set', () => {
  const at = (id, slot, createdAt, mealTime = '') => meal(id, { slot, createdAt, mealTime });
  const mains = [at('아침', '아침', 1), at('점심', '점심', 2), at('저녁', '저녁', 3)];
  const order = (extra, hour = 6) => sortMealsForDisplay([...extra, ...mains], hour).map((m) => m.id).join(' ');
  assert.equal(order([at('간식', '간식', 9, '15:00')]), '아침 점심 간식 저녁');
  assert.equal(order([at('간식', '간식', 9)]), '아침 점심 저녁 간식');
  assert.equal(order([at('간식', '간식', 2.5)]), '아침 점심 간식 저녁');
  assert.equal(order([at('야식', '간식', 9, '01:00')]), '아침 점심 저녁 야식');
  assert.equal(order([at('커피', '음료', 9, '07:00')]), '커피 아침 점심 저녁');
  assert.equal(order([at('b', '간식', 7, '16:00'), at('n', '간식', 2.5), at('a', '음료', 9, '14:00')]), '아침 점심 a b n 저녁');
  const lateLunch = [at('점심', '점심', 1, '15:30'), at('간식', '간식', 2, '15:00')];
  assert.equal(sortMealsForDisplay(lateLunch).map((m) => m.id).join(' '), '간식 점심');
});

await check('symptoms reach the summary even when their tags are not tracked', () => {
  const week = Array.from({ length: 4 }, (_, i) => meal(`w${i}`, { tags: ['heartburn', 'delivery', 'flour'] }));
  const { tracked, signals } = summaryTagCounts(week, ['flour']);
  assert.deepEqual(tracked, { flour: 4 });
  assert.deepEqual(signals, { flour: 4, heartburn: 4 });
  assert.match(flowInsight(week, signals, 0, '이번 주', ['flour']), /속쓰림을 4번/);
  assert.ok(getWeekHighlights(week, signals, 0).some((h) => h.type === 'watch' && /속쓰림/.test(h.text)));
});

await check('patterns need repeated overlap beyond the usual rate', () => {
  const span = { weekStart: '2026-01-22', endDate: '2026-01-28' };
  const day = (i) => addDays('2026-01-01', i);
  const make = (tagsFor, extra = () => ({})) => Array.from({ length: 28 }, (_, i) => meal(`p${i}`, { date: day(i), tags: tagsFor(i), ...extra(i) }));
  const spicy = [3, 10, 17, 24];
  const linked = make((i) => [...(spicy.includes(i) ? ['spicy'] : []), ...([3, 10, 24, 6].includes(i) ? ['heartburn'] : [])]);
  assert.equal(findPattern({ meals: linked, ...span }), '최근 4주 동안 속쓰림을 기록한 4번 중 3번은 매운 음식을 먹었을 때예요');
  assert.match(findPattern({ meals: linked, ...span, period: '지난주' }), /^지난주까지 4주 동안/);
  // 매일 먹는 음식은 겹쳐도 비교할 대상이 없고, 이번 주에 겹친 기록이 없으면 지난 이야기라 말하지 않는다.
  assert.equal(findPattern({ meals: make((i) => ['flour', ...(i % 5 === 0 ? ['heartburn'] : [])]), ...span }), null);
  assert.equal(findPattern({ meals: linked.filter((m) => m.date < span.weekStart), ...span }), null);
  // 두 번은 우연일 수 있고, 서로 다른 끼니에 남긴 기록은 겹친 것이 아니다.
  assert.equal(findPattern({ meals: make((i) => ([10, 24].includes(i) ? ['spicy', 'heartburn'] : [])), ...span }), null);
  assert.equal(findPattern({ meals: make((i) => (i % 7 === 3 ? ['spicy'] : i % 7 === 4 ? ['heartburn'] : [])), ...span }), null);

  const late = [2, 9, 16, 23];
  const dailyNotes = Object.fromEntries(Array.from({ length: 28 }, (_, i) => [day(i), { mood: late.includes(i - 1) ? 'bad' : 'good' }]));
  const dinners = make((i) => (late.includes(i) ? ['late'] : []), () => ({ slot: '저녁' }));
  assert.equal(findPattern({ meals: dinners, dailyNotes, ...span }), '최근 4주 동안 컨디션이 나빴던 4일 모두 전날 야식을 먹었어요');
});

await check('week change compares similar weeks and keeps symptoms first', () => {
  const week = (n, tagsFor, extra = {}) => Array.from({ length: n }, (_, i) => meal(`c${i}`, { tags: tagsFor(i), ...extra }));
  const delivery = (n, k) => week(n, (i) => (i < k ? ['delivery'] : []));
  const trackedTags = ['delivery'];
  assert.equal(findChange({ current: delivery(8, 2), previous: delivery(8, 5), trackedTags }), '지난주 이맘때보다 배달/외식을 덜 했네요, 좋은 변화예요 (5번 → 2번)');
  const veg = (k) => week(8, (i) => (i < k ? ['veg'] : []));
  assert.match(findChange({ current: veg(5), previous: veg(2), trackedTags: ['veg'] }), /채소를 더 챙겼네요, 좋은 변화예요/);
  for (const { id } of DEFAULT_TAGS) {
    const [some, none] = [week(8, (i) => (i < 4 ? [id] : [])), week(8, () => [])];
    const care = DEFAULT_TAGS.find((t) => t.id === id).group === 'care';
    for (const [current, previous, more] of [[some, none, true], [none, some, false]]) {
      const text = findChange({ current, previous, trackedTags: [id] });
      assert.doesNotMatch(text, /undefined|null/);
      assert.equal(/네요, 좋은 변화예요 \(/.test(text), more === care, `${id}: ${text}`);
    }
  }
  assert.match(findChange({ current: delivery(8, 5), previous: delivery(8, 2), trackedTags, period: '지난주' }), /^그 전주보다 배달\/외식을 더 했어요, 다음엔 조금 줄여봐요 \(2번 → 5번\)/);
  assert.equal(findChange({ current: delivery(8, 2), previous: delivery(20, 5), trackedTags }), null);
  assert.equal(findChange({ current: delivery(8, 2), previous: delivery(8, 5), trackedTags: [] }), null);
  const sick = week(8, (i) => (i < 2 ? ['heartburn'] : []));
  assert.equal(findChange({ current: sick, previous: delivery(8, 5), trackedTags }), '지난주 이맘때보다 속쓰림 기록이 늘었어요, 그때 먹은 메뉴를 살펴봐요 (0번 → 2번)');
  const steady = delivery(8, 5).map((m, i) => ({ ...m, tags: i < 2 ? [...m.tags, 'heartburn'] : m.tags }));
  assert.equal(findChange({ current: sick, previous: steady, trackedTags }), null);
});

await check('summary insight falls back to the weekly message', () => {
  const date = effectiveDateKey(0);
  const meals = [1, 2].map((i) => meal(`s${i}`, { date, slot: '간식', tags: ['heartburn'] }));
  assert.match(summaryInsight({ meals, dailyNotes: {}, trackedTags: [] }), /이번 주 속쓰림을 2번 기록했어요/);
  assert.equal(summaryInsight({ meals: [], dailyNotes: {} }), '이번 주 기록이 없어요');
});

await check('favorites bring food only, never past symptoms', () => {
  const draft = meal('new', { slot: '점심', title: '', tags: [], fullness: '적당함', speed: '모르겠음', memo: '' });
  const fav = { slot: '저녁', title: '마라탕', tags: ['spicy', 'heartburn', 'late'], carbs: '많이', fullness: '배 터질 것 같음', speed: '20분 이내', memo: '속이 쓰렸다' };
  const next = applyFavoriteToDraft(draft, fav, []);
  assert.deepEqual([next.slot, next.title, next.tags, next.carbs], ['점심', '마라탕', ['spicy'], '많이']);
  assert.deepEqual([next.fullness, next.speed, next.memo], ['적당함', '모르겠음', '']);

  const coffee = applyFavoriteToDraft(draft, { slot: '음료', title: '커피', tags: ['caffeine'], carbs: '없음' }, []);
  assert.deepEqual([coffee.slot, coffee.tags], ['음료', ['caffeine']]);
  assert.equal(applyFavoriteToDraft({ ...draft, slot: '음료' }, fav, []).slot, '저녁');
  assert.equal(applyFavoriteToDraft({ ...draft, slot: '음료' }, fav, [meal('d', { slot: '저녁', date: draft.date })]).slot, '간식');
});

await check('search lists each day in the same order as home', () => {
  const day = '2026-01-05';
  const meals = [
    meal('dinner', { date: day, slot: '저녁', title: '밥', createdAt: 1 }),
    meal('breakfast', { date: day, slot: '아침', title: '밥', createdAt: 2 }),
    meal('next', { date: '2026-01-06', slot: '점심', title: '밥', createdAt: 0 }),
    meal('other', { date: day, slot: '점심', title: '면', createdAt: 3 }),
  ];
  const ids = (order) => searchMealsByDate(meals, ' 밥 ', order).map(([date, list]) => [date, list.map((m) => m.id)]);
  assert.deepEqual(ids('oldest'), [[day, ['breakfast', 'dinner']], ['2026-01-06', ['next']]]);
  assert.deepEqual(ids('newest'), [['2026-01-06', ['next']], [day, ['dinner', 'breakfast']]]);
  assert.deepEqual(searchMealsByDate(meals, '  '), []);
});

await check('importBackup skips broken items and keeps the valid ones', () => {
  reset({ meals: [] });
  const result = get().importBackup(JSON.stringify({
    app: 'kkinilog',
    state: { meals: [null, meal('ok'), meal('no-date', { date: undefined }), meal('bad-date', { date: '2026-99-99' }), meal('bad-slot', { slot: 'x' })], favorites: [null] },
  }));
  assert.equal(result.ok, true);
  assert.deepEqual(get().appState.meals.map((m) => m.id), ['ok']);
});

await check('clearIfTossUnlinked wipes only when Toss confirms the link is gone', async () => {
  reset({ meals: [meal('local')] });
  let unlinked = true;
  let asked = 0;
  configurePlatform({ auth: { isTossUnlinked: async () => { asked++; return unlinked; } } });

  // 토스로 로그인한 적 없는 기기의 기록은 확인조차 하지 않고 그대로 둔다.
  assert.equal(await get().clearIfTossUnlinked(), false);
  assert.equal(asked, 0);
  assert.equal(get().appState.meals.length, 1);

  await get().setUser({ uid: 'toss_7', isAnonymous: false });
  assert.equal(stored.get(TOSS_UID_KEY), 'toss_7');
  await get().setUser(null);

  // 세션만 풀리고 연결은 살아 있으면 지우지 않는다.
  unlinked = false;
  assert.equal(await get().clearIfTossUnlinked(), false);
  assert.equal(get().appState.meals.length, 1);

  unlinked = true;
  assert.equal(await get().clearIfTossUnlinked(), true);
  assert.equal(get().appState.meals.length, 0);
  assert.equal(stored.has(STORAGE_KEY), false);
  assert.equal(stored.has(TOSS_UID_KEY), false);
  configurePlatform({ auth: { isTossUnlinked: null } });
});

console.log(`${failures} failure(s)`);
process.exit(failures ? 1 : 0);
