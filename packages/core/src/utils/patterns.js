import { SYMPTOM_TAGS } from '../constants';
import { addDays, effectiveDateKey, weekEndByOffset, weekStartByOffset, weekTitle } from './date';
import { flowInsight } from './insights';
import { mealsForWeekOffset, summaryTagCounts, tagById, visibleTagsForSlot } from './meal';
import { josa } from './text';

const WINDOW_DAYS = 28;
const MIN_TOGETHER = 3;
const MIN_COMPARED = 5;
const MIN_SHARE = 0.5;
const MIN_RATE_RATIO = 2;
// 한 번에 수십 개 조합을 비교하므로 흔히 쓰는 0.05보다 엄격하게 잡는다.
const MAX_CHANCE = 0.005;

const tagFactor = (id, copy) => ({
  copy,
  applies: (m) => visibleTagsForSlot(m.slot, [id]).length > 0,
  has: (m) => m.tags.includes(id),
});
// 입력 기본값(적당함, 보통, 모르겠음)은 직접 고른 것인지 알 수 없어 비교에 쓰지 않는다.
const fieldFactor = (field, value, copy) => ({
  copy,
  applies: (m) => m.slot !== '음료',
  has: (m) => m[field] === value,
});

const DISCOMFORT_FACTORS = [
  tagFactor('spicy', '매운 음식을 먹었을 때'),
  tagFactor('fried', '기름진 음식을 먹었을 때'),
  tagFactor('flour', '밀가루 음식을 먹었을 때'),
  tagFactor('sodium', '짠 음식을 먹었을 때'),
  tagFactor('sweet', '당이 있는 걸 먹었을 때'),
  tagFactor('fruit', '과일을 먹었을 때'),
  tagFactor('caffeine', '카페인 음료를 마셨을 때'),
  tagFactor('carbonated', '탄산음료를 마셨을 때'),
  tagFactor('alcohol', '술을 마셨을 때'),
  tagFactor('late', '야식을 먹었을 때'),
  tagFactor('delivery', '배달/외식으로 먹었을 때'),
  fieldFactor('carbs', '많이', '탄수화물을 많이 먹었을 때'),
  fieldFactor('speed', '20분 이내', '20분 안에 먹었을 때'),
  fieldFactor('fullness', '배 터질 것 같음', '많이 배불렀을 때'),
];

const COMFORT_FACTORS = [
  tagFactor('home', '집밥을 먹었을 때'),
  tagFactor('veg', '채소를 먹었을 때'),
  tagFactor('protein', '단백질을 먹었을 때'),
  fieldFactor('speed', '1시간 이상', '천천히 먹었을 때'),
  fieldFactor('fullness', '가볍게 먹음', '가볍게 먹었을 때'),
];

const PREVIOUS_DAY_FACTORS = [
  { copy: '전날 야식을 먹었어요', has: (m) => m.tags.includes('late') },
  { copy: '전날 술을 마셨어요', has: (m) => m.tags.includes('alcohol') },
  { copy: '전날 저녁에 많이 배불렀어요', has: (m) => m.slot === '저녁' && m.fullness === '배 터질 것 같음' },
];

// 둘이 아무 관계가 없는데도 이만큼 넘게 겹칠 확률(피셔의 정확 검정, 단측).
function chanceOfOverlap(together, withFactor, withOutcome, total) {
  const logFactorial = [0];
  for (let i = 1; i <= total; i++) logFactorial[i] = logFactorial[i - 1] + Math.log(i);
  const logChoose = (n, k) => logFactorial[n] - logFactorial[k] - logFactorial[n - k];
  let sum = 0;
  for (let k = together; k <= Math.min(withFactor, withOutcome); k++) {
    if (withOutcome - k > total - withFactor) continue;
    sum += Math.exp(logChoose(withFactor, k) + logChoose(total - withFactor, withOutcome - k) - logChoose(total, withOutcome));
  }
  return sum;
}

// rows: [{ factor, outcome, recent }]. 요인이 있을 때 결과가 뚜렷하게 더 잦으면 겹친 횟수와 우연일 확률을 돌려준다.
function compare(rows, outcomeTotal) {
  const withFactor = rows.filter((r) => r.factor);
  const without = rows.length - withFactor.length;
  const both = withFactor.filter((r) => r.outcome);
  const together = both.length;
  const outcomeOnly = rows.filter((r) => r.outcome).length - together;
  if (together < MIN_TOGETHER || without < MIN_COMPARED || together / outcomeTotal < MIN_SHARE) return null;
  if (!both.some((r) => r.recent)) return null;
  if (together / withFactor.length < MIN_RATE_RATIO * (outcomeOnly / without)) return null;
  const chance = chanceOfOverlap(together, withFactor.length, together + outcomeOnly, rows.length);
  return chance <= MAX_CHANCE ? { together, chance } : null;
}

const overlapCopy = (total, together, unit) => (
  total === together ? `${total}${unit} 모두` : `${total}${unit} 중 ${together}${unit}은`
);

const strongest = (found) => found.sort((a, b) => a.chance - b.chance || b.together - a.together)[0] ?? null;

// 최근 4주에서 증상·컨디션과 자주 겹친 식사를 찾는다. 보고 있는 주에 실제로 겹친 기록이 있을 때만 말한다.
export function findPattern({ meals, dailyNotes = {}, weekStart, endDate, period = '이번 주' }) {
  const from = addDays(endDate, 1 - WINDOW_DAYS);
  const recentMeals = meals.filter((m) => m.date >= from && m.date <= endDate);
  const range = period === '이번 주' ? '최근 4주 동안' : `${period}까지 4주 동안`;

  const mealPatterns = (outcomeId, factors) => {
    const total = recentMeals.filter((m) => m.tags.includes(outcomeId)).length;
    if (total < MIN_TOGETHER) return [];
    const { label } = tagById(outcomeId);
    return factors.flatMap((factor) => {
      const result = compare(recentMeals.filter(factor.applies).map((m) => ({
        factor: factor.has(m), outcome: m.tags.includes(outcomeId), recent: m.date >= weekStart,
      })), total);
      return result ? [{ ...result, msg: `${range} ${label}${josa(label, '을/를')} 기록한 ${overlapCopy(total, result.together, '번')} ${factor.copy}예요` }] : [];
    });
  };

  const byDate = new Map();
  recentMeals.forEach((m) => byDate.set(m.date, [...(byDate.get(m.date) ?? []), m]));
  // 전날 기록이 없는 날은 야식을 안 먹은 건지 안 적은 건지 알 수 없어 뺀다.
  const days = Object.entries(dailyNotes)
    .filter(([date, note]) => date <= endDate && note?.mood && byDate.has(addDays(date, -1)))
    .map(([date, note]) => ({ date, bad: note.mood === 'bad', before: byDate.get(addDays(date, -1)) }));
  const badDays = days.filter((d) => d.bad).length;
  const conditionPatterns = PREVIOUS_DAY_FACTORS.flatMap((factor) => {
    const result = compare(days.map((d) => ({
      factor: d.before.some(factor.has), outcome: d.bad, recent: d.date >= weekStart,
    })), badDays);
    return result ? [{ ...result, msg: `${range} 컨디션이 나빴던 ${overlapCopy(badDays, result.together, '일')} ${factor.copy}` }] : [];
  });

  const discomfort = strongest([
    ...SYMPTOM_TAGS.flatMap((id) => mealPatterns(id, DISCOMFORT_FACTORS)),
    ...conditionPatterns,
  ]);
  return (discomfort ?? strongest(mealPatterns('comfortable', COMFORT_FACTORS)))?.msg ?? null;
}

// [덜 했을 때, 더 했을 때]
const CHANGE_COPY = {
  flour: ['밀가루 음식을 덜 먹었어요', '밀가루 음식을 더 먹었어요'],
  sweet: ['단것을 덜 먹었어요', '단것을 더 먹었어요'],
  caffeine: ['카페인 음료를 덜 마셨어요', '카페인 음료를 더 마셨어요'],
  carbonated: ['탄산음료를 덜 마셨어요', '탄산음료를 더 마셨어요'],
  fried: ['기름진 음식을 덜 먹었어요', '기름진 음식을 더 먹었어요'],
  spicy: ['매운 음식을 덜 먹었어요', '매운 음식을 더 먹었어요'],
  sodium: ['짠 음식을 덜 먹었어요', '짠 음식을 더 먹었어요'],
  alcohol: ['술을 덜 마셨어요', '술을 더 마셨어요'],
  late: ['야식을 덜 먹었어요', '야식을 더 먹었어요'],
  delivery: ['배달/외식을 덜 했어요', '배달/외식을 더 했어요'],
  veg: ['채소를 덜 챙겼어요', '채소를 더 챙겼어요'],
  protein: ['단백질을 덜 챙겼어요', '단백질을 더 챙겼어요'],
  water: ['물을 덜 챙겼어요', '물을 더 챙겼어요'],
  home: ['집밥을 덜 먹었어요', '집밥을 더 먹었어요'],
  fruit: ['과일을 덜 챙겼어요', '과일을 더 챙겼어요'],
  comfortable: ['속이 편했던 기록이 줄었어요', '속이 편했던 기록이 늘었어요'],
  fast: ['빨리 먹은 끼니가 줄었어요', '빨리 먹은 끼니가 늘었어요'],
};

const welcome = (fact) => `${fact.replace(/어요$/, '네요')}, 좋은 변화예요`;

const isGoodChange = (item) => (item.now > item.before) === item.care;

// 좋아진 변화는 사람을 평가하지 않고 변화를 반기고, 아쉬운 변화는 탓하지 않고 다음에 할 일을 말한다.
function changeCopy(item) {
  const good = isGoodChange(item);
  if (item.symptom || item.id === 'comfortable') {
    const fact = CHANGE_COPY[item.id]?.[Number(item.now > item.before)]
      ?? `${item.label} 기록이 ${item.now > item.before ? '늘었어요' : '줄었어요'}`;
    return good ? welcome(fact) : `${fact}, 그때 먹은 메뉴를 살펴봐요`;
  }
  const fact = CHANGE_COPY[item.id][Number(item.now > item.before)];
  if (good) return welcome(fact);
  if (item.id === 'fast') return `${fact}, 다음 끼니는 천천히 먹어봐요`;
  return `${fact}, ${item.care ? '다음 끼니에 챙겨봐요' : '다음엔 조금 줄여봐요'}`;
}

const MIN_CHANGE = 2;
const MIN_WEEK_MEALS = 5;
const MIN_RECORD_RATIO = 0.7;

// 지난주 같은 요일까지와 비교한다. 두 주의 기록 양이 크게 다르면 식습관이 아니라 기록 습관이 바뀐 것이라 비교하지 않는다.
export function findChange({ current, previous, trackedTags, period = '이번 주' }) {
  const foods = [current, previous].map((list) => list.filter((m) => m.slot !== '음료'));
  const sizes = foods.map((list) => list.length);
  if (Math.min(...sizes) < MIN_WEEK_MEALS || Math.min(...sizes) / Math.max(...sizes) < MIN_RECORD_RATIO) return null;

  const [now, before] = [current, previous].map((list) => summaryTagCounts(list, trackedTags).signals);
  const [fastNow, fastBefore] = foods.map((list) => list.filter((m) => m.speed === '20분 이내').length);
  const items = [
    ...[...new Set([...SYMPTOM_TAGS, ...trackedTags])].map((id) => ({
      id, label: tagById(id).label, care: tagById(id).group === 'care', symptom: SYMPTOM_TAGS.includes(id), now: now[id] || 0, before: before[id] || 0,
    })),
    { id: 'fast', care: false, symptom: false, now: fastNow, before: fastBefore },
  ];
  // 이번 주에 되풀이된 증상이 있으면 다른 변화보다 증상을 먼저 알려야 하므로 증상의 변화만 본다.
  const symptomRepeated = items.some((i) => i.symptom && i.now >= 2);
  const [top] = items
    .filter((i) => Math.abs(i.now - i.before) >= MIN_CHANGE && (!symptomRepeated || (i.symptom && i.now >= 2)))
    .sort((a, b) => Number(b.symptom) - Number(a.symptom) || Math.abs(b.now - b.before) - Math.abs(a.now - a.before)
      || Number(isGoodChange(b)) - Number(isGoodChange(a)));
  if (!top) return null;
  const counts = `(${top.before}번 → ${top.now}번)`;
  return `${period === '이번 주' ? '지난주 이맘때' : '그 전주'}보다 ${changeCopy(top)} ${counts}`;
}

// 요약 맨 위 문구. 되풀이된 패턴, 지난주와 달라진 점, 한 주의 특징 순서로 찾는다.
export function summaryInsight({ meals, dailyNotes, trackedTags = [], weekOffset = 0, dayStartHour = 0 }) {
  const period = weekTitle(weekOffset);
  const weekStart = weekStartByOffset(weekOffset, dayStartHour);
  const endDate = weekOffset === 0 ? effectiveDateKey(dayStartHour) : weekEndByOffset(weekOffset, dayStartHour);
  const current = mealsForWeekOffset(meals, weekOffset, dayStartHour);
  const inRange = (from, to) => meals.filter((m) => m.date >= from && m.date <= to);
  return findPattern({ meals, dailyNotes, weekStart, endDate, period })
    ?? findChange({ current, previous: inRange(addDays(weekStart, -7), addDays(endDate, -7)), trackedTags, period })
    ?? flowInsight(current, summaryTagCounts(current, trackedTags).signals, 0, period, trackedTags);
}
