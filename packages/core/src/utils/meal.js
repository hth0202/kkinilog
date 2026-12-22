import { DEFAULT_TAGS, MEAL_SLOT_ORDER, REPEATABLE_SLOTS, SYMPTOM_TAGS } from '../constants';
import { todayKey, effectiveDateKey, addDays, weekStartByOffset, weekEndByOffset } from './date';

export function tagById(id) {
  return DEFAULT_TAGS.find((t) => t.id === id) ?? null;
}

export function isRepeatableSlot(slot) {
  return REPEATABLE_SLOTS.includes(slot);
}

export function visibleTagsForSlot(slot, selectedTags) {
  return DEFAULT_TAGS.filter((tag) => {
    if (!selectedTags.includes(tag.id)) return false;
    if (tag.onlySlots && !tag.onlySlots.includes(slot)) return false;
    if (tag.hideInSlots && tag.hideInSlots.includes(slot)) return false;
    return true;
  });
}

export function applyTagToggle(currentTags, id, forceAdd = false) {
  const tag = tagById(id);
  if (!tag) return currentTags;
  const exists = currentTags.includes(id);
  if (exists && !forceAdd) return currentTags.filter((tid) => tid !== id);
  let next = currentTags;
  const discomfort = ['bloat', 'heartburn', 'stomachache'];
  if (id === 'comfortable') next = next.filter((tid) => !discomfort.includes(tid));
  if (discomfort.includes(id)) next = next.filter((tid) => tid !== 'comfortable');
  if (tag.exclusiveGroup) {
    next = next.filter((tid) => tagById(tid)?.exclusiveGroup !== tag.exclusiveGroup);
  }
  return next.includes(id) ? next : [...next, id];
}

export function normalizeTags(tags) {
  return tags.reduce((acc, id) => applyTagToggle(acc, id, true), []);
}

export function tagsForSlot(tags = [], slot) {
  const allowed = visibleTagsForSlot(slot, DEFAULT_TAGS.map((t) => t.id)).map((t) => t.id);
  return normalizeTags(tags.filter((id) => allowed.includes(id)));
}

export function slotIsTaken(meals, slot, exceptId = null, date = todayKey()) {
  if (isRepeatableSlot(slot)) return false;
  return meals.some((m) => m.date === date && m.slot === slot && m.id !== exceptId);
}

export function migrateSpeed(speed) {
  if (speed === '10분 이내') return '20분 이내';
  if (speed === '20-30분' || speed === '30-50분 이내') return '20분 초과~1시간 미만';
  return speed;
}

const USUAL_MEAL_MINUTES = { 아침: 8 * 60, 점심: 12 * 60, 저녁: 18 * 60 };

// 하루 시작 시간 전에 먹은 것은 그날의 끝으로 본다(시작이 6시면 새벽 1시는 25시).
function minutesOfDay(mealTime, dayStartHour) {
  const match = /^(\d{2}):(\d{2})/.exec(mealTime || '');
  if (!match) return null;
  const hour = Number(match[1]);
  return (hour < dayStartHour ? hour + 24 : hour) * 60 + Number(match[2]);
}

// 간식·음료를 어느 끼니 뒤에 둘지 정한다. 먹은 시간이 있으면 시간으로, 없으면 입력한 순서로 비교한다.
function displayOrderForMeal(meal, mainMeals, dayStartHour) {
  if (!isRepeatableSlot(meal.slot)) return (MEAL_SLOT_ORDER[meal.slot] ?? 10) * 1000;
  const eatenAt = minutesOfDay(meal.mealTime, dayStartHour);
  const isBefore = (main) => (eatenAt === null
    ? Number(main.createdAt || 0) <= Number(meal.createdAt || 0)
    : (minutesOfDay(main.mealTime, dayStartHour) ?? USUAL_MEAL_MINUTES[main.slot]) <= eatenAt);
  const anchor = mainMeals.filter(isBefore)
    .reduce((latest, main) => Math.max(latest, MEAL_SLOT_ORDER[main.slot] ?? latest), -1);
  return anchor * 1000 + 500;
}

export function sortMealsForDisplay(meals, dayStartHour = 0) {
  const main = meals.filter((m) => !isRepeatableSlot(m.slot));
  const order = new Map(meals.map((m) => [m, displayOrderForMeal(m, main, dayStartHour)]));
  const eatenAt = (m) => minutesOfDay(m.mealTime, dayStartHour) ?? Infinity;
  return [...meals].sort((a, b) => {
    const diff = order.get(a) - order.get(b);
    if (diff !== 0) return diff;
    if (eatenAt(a) !== eatenAt(b)) return eatenAt(a) < eatenAt(b) ? -1 : 1;
    const tsDiff = Number(a.createdAt || 0) - Number(b.createdAt || 0);
    if (tsDiff !== 0) return tsDiff;
    return String(a.id ?? '').localeCompare(String(b.id ?? ''));
  });
}

export function mealsForDate(meals, dateKey, dayStartHour = 0) {
  return sortMealsForDisplay(meals.filter((m) => m.date === dateKey), dayStartHour);
}

export function mealsForWeekOffset(meals, offset, dayStartHour = 0) {
  const start = weekStartByOffset(offset, dayStartHour);
  const end = offset === 0 ? effectiveDateKey(dayStartHour) : weekEndByOffset(offset, dayStartHour);
  return meals.filter((m) => m.date >= start && m.date <= end);
}

export function countTags(meals) {
  return meals.reduce((acc, meal) => {
    meal.tags.forEach((id) => { acc[id] = (acc[id] || 0) + 1; });
    return acc;
  }, {});
}

// tracked는 태그 목록과 수치에, signals는 요약 문구와 하이라이트에 쓴다.
export function summaryTagCounts(meals, trackedTags) {
  const counts = Object.entries(countTags(meals));
  const pick = (ids) => Object.fromEntries(counts.filter(([id]) => ids.includes(id)));
  return { tracked: pick(trackedTags), signals: pick([...trackedTags, ...SYMPTOM_TAGS]) };
}

// 즐겨찾기에서는 음식 정보만 가져온다. 식후 증상, 포만감, 속도, 메모는 먹을 때마다 달라서
// 그대로 복사하면 겪지 않은 증상이 집계된다.
export function applyFavoriteToDraft(draft, favorite, meals) {
  let { slot } = draft;
  if (isRepeatableSlot(favorite.slot)) slot = favorite.slot;
  else if (slot === '음료') slot = slotIsTaken(meals, favorite.slot, draft.id, draft.date) ? '간식' : favorite.slot;
  const foodTags = favorite.tags.filter((id) => tagById(id)?.category !== '먹고 나서');
  return { ...draft, slot, title: favorite.title, tags: tagsForSlot(foodTags, slot), carbs: favorite.carbs };
}

// 날짜 안에서도 홈 화면과 같은 순서를 쓴다. 최신순이면 그 순서를 뒤집는다.
export function searchMealsByDate(meals, query, order = 'newest', dayStartHour = 0) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const byDate = new Map();
  meals.forEach((m) => {
    const texts = [m.title, m.slot, m.memo, ...m.tags.map((id) => tagById(id)?.label)];
    if (!texts.some((text) => String(text ?? '').toLowerCase().includes(q))) return;
    byDate.set(m.date, [...(byDate.get(m.date) ?? []), m]);
  });
  const groups = [...byDate.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([date]) => {
      const matched = new Set(byDate.get(date));
      return [date, mealsForDate(meals, date, dayStartHour).filter((m) => matched.has(m))];
    });
  return order === 'newest' ? groups.reverse().map(([date, list]) => [date, list.reverse()]) : groups;
}

export function getStreakDays(meals, dayStartHour = 0) {
  const dates = new Set(meals.map((m) => m.date));
  let streak = 0;
  let date = effectiveDateKey(dayStartHour);
  while (dates.has(date)) { streak++; date = addDays(date, -1); }
  return streak;
}

export function recommendedSlot(meals, date = todayKey()) {
  const taken = new Set(meals.filter((m) => m.date === date).map((m) => m.slot));
  const mainOrder = ['아침', '점심', '저녁'];
  let lastIdx = -1;
  mainOrder.forEach((slot, i) => { if (taken.has(slot)) lastIdx = i; });
  if (lastIdx < mainOrder.length - 1) return mainOrder[lastIdx + 1];
  return '간식';
}

export function availableSlot(meals, preferred, exceptId = null, date = todayKey()) {
  if (preferred && !slotIsTaken(meals, preferred, exceptId, date)) return preferred;
  const SLOTS = ['아침', '점심', '저녁', '간식', '음료'];
  return SLOTS.find((s) => !slotIsTaken(meals, s, exceptId, date)) ?? null;
}
