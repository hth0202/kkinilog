import { MEAL_SLOTS } from '../constants';

export function createBackupPayload(appState, normalizeFn) {
  return {
    app: 'kkinilog',
    backupVersion: 1,
    exportedAt: new Date().toISOString(),
    state: normalizeFn(appState || {}),
  };
}

export function parseBackupJson(rawText, normalizeFn) {
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('올바른 JSON 파일이 아니에요');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('끼니록 백업 형식이 아니에요');
  }

  const candidate =
    parsed.app === 'kkinilog' && parsed.state && typeof parsed.state === 'object'
      ? parsed.state
      : Array.isArray(parsed.state?.meals)
        ? parsed.state
        : Array.isArray(parsed.meals)
          ? parsed
          : null;

  if (!candidate) {
    throw new Error('끼니록 백업 형식이 아니에요');
  }

  const isItem = (item) => item && typeof item === 'object' && typeof item.id === 'string' && item.id;
  const isMeal = (meal) => isItem(meal)
    && MEAL_SLOTS.includes(meal.slot)
    && /^\d{4}-\d{2}-\d{2}$/.test(meal.date)
    && !Number.isNaN(Date.parse(meal.date));

  // 날짜나 끼니가 깨진 기록이 하나라도 섞이면 검색 화면이 열리지 않으므로 걸러낸다.
  return normalizeFn({
    ...candidate,
    meals: Array.isArray(candidate.meals) ? candidate.meals.filter(isMeal) : [],
    favorites: Array.isArray(candidate.favorites) ? candidate.favorites.filter(isItem) : [],
  });
}
