import { countTags, tagById } from './meal';
import { josa } from './text';

function computeSignals(meals, counts) {
  meals = meals.filter((m) => m.slot !== '음료');
  return {
    mealCount: meals.length,
    highCarbCount: meals.filter((m) => m.carbs === '많이').length,
    lowCarbCount: meals.filter((m) => m.carbs === '적게').length,
    bingeCount: meals.filter((m) => m.fullness === '배 터질 것 같음').length,
    highFullnessCount: meals.filter((m) => ['적당에서 약간 배부름', '배 터질 것 같음'].includes(m.fullness)).length,
    balancedCount: meals.filter((m) => m.fullness === '적당함').length,
    lightCount: meals.filter((m) => m.fullness === '가볍게 먹음').length,
    lowCount: meals.filter((m) => m.fullness === '배고픔만 겨우 채움').length,
    fastCount: meals.filter((m) => m.speed === '20분 이내').length,
    slowCount: meals.filter((m) => m.speed === '1시간 이상').length,
    bloatCount: counts.bloat || 0,
    heartburnCount: counts.heartburn || 0,
    sleepyCount: counts.sleepy || 0,
    comfortableCount: counts.comfortable || 0,
    vegCount: counts.veg || 0,
    proteinCount: counts.protein || 0,
    sweetCount: counts.sweet || 0,
    sodiumCount: counts.sodium || 0,
    deliveryCount: counts.delivery || 0,
    homeCount: counts.home || 0,
    stomachacheCount: counts.stomachache || 0,
    alcoholCount: counts.alcohol || 0,
    lateCount: counts.late || 0,
    greasySpicyCount: meals.filter((m) => m.tags.includes('fried') || m.tags.includes('spicy')).length,
  };
}

// 앞 묶음에 해당하는 문구가 있으면 뒤 묶음은 보지 않는다. 횟수 가중치가 쌓여도 묶음 순서는 뒤집히지 않는다.
function pickMessage(tiers) {
  for (const tier of tiers) {
    const [best] = tier.filter((c) => c.cond).sort((a, b) => b.score - a.score);
    if (best) return best.msg;
  }
  return null;
}

export function todayInsight(meals, counts, dayCopy = '오늘') {
  if (!meals.length) return dayCopy === '오늘' ? '오늘 첫 끼니를 남겨봐요' : '이날 기록이 없어요';
  const s = computeSignals(meals, counts);

  const discomfort = [
    { score: 680 + (s.heartburnCount + s.bloatCount) * 20,
      cond: s.heartburnCount > 0 && s.bloatCount > 0,
      msg: '속이 좀 불편했네요, 어떤 메뉴였는지 메모에 남겨봐요' },
    { score: 640 + s.heartburnCount * 20,
      cond: s.heartburnCount > 0,
      msg: '속쓰림이 있었어요, 자극적인 음식이 있었는지 살펴봐요' },
    { score: 620 + (s.bloatCount + s.sleepyCount) * 20,
      cond: s.bloatCount > 0 && s.sleepyCount > 0,
      msg: '더부룩했던 기록과 졸렸던 기록이 있어요. 그때 먹은 메뉴와 메모를 살펴봐요' },
    { score: 600 + s.bloatCount * 20,
      cond: s.bloatCount >= 2,
      msg: '더부룩함이 여러 번이었어요, 어떤 끼니 후였는지 살펴봐요' },
    { score: 560,
      cond: s.bloatCount > 0,
      msg: '더부룩함이 한 번 있었어요, 어떤 메뉴였는지 살펴봐요' },
    { score: 550,
      cond: s.stomachacheCount > 0,
      msg: '배아픔이 있었어요, 어떤 메뉴였는지 메모에 남겨봐요' },
    { score: 540,
      cond: s.sleepyCount > 0 && s.highCarbCount > 0,
      msg: '졸렸던 기록과 탄수화물이 많았던 기록이 있어요. 그때 먹은 메뉴와 메모를 살펴봐요' },
    { score: 510,
      cond: s.sleepyCount > 0,
      msg: '식후에 졸리기도 했네요, 식사 속도나 양이 어땠는지 살펴봐요' },
  ];

  const warnings = [
    { score: 430 + s.bingeCount * 20 + s.fastCount,
      cond: s.bingeCount > 0 && s.fastCount > 0,
      msg: '빠르게 먹은 기록과 많이 배불렀던 기록이 있어요. 다음 끼니는 조금 천천히 먹어봐요' },
    { score: 400 + s.bingeCount * 20,
      cond: s.bingeCount > 0,
      msg: '많이 먹은 끼니가 있었어요, 다음엔 한 박자 느리게요' },
    { score: 370 + s.deliveryCount * 20,
      cond: s.deliveryCount >= 2 && s.deliveryCount === s.mealCount,
      msg: `오늘 기록한 ${s.mealCount}끼 모두 배달/외식이에요. 다음 끼니는 집밥 어때요?` },
    { score: 350 + s.deliveryCount * 20,
      cond: s.deliveryCount >= 2,
      msg: `오늘 배달/외식을 ${s.deliveryCount}번 기록했어요. 다음 끼니는 집밥 어때요?` },
    { score: 330 + s.sodiumCount * 20,
      cond: s.sodiumCount >= 2,
      msg: '짠 게 좀 많았네요, 물을 조금 더 마셔봐요' },
    { score: 310 + s.highCarbCount * 20,
      cond: s.highCarbCount >= 2 && s.vegCount === 0 && s.proteinCount === 0,
      msg: '탄수화물이 많은 편이었어요, 채소나 단백질을 곁들이면 더 좋아요' },
    { score: 295 + s.highCarbCount * 20,
      cond: s.highCarbCount >= 2 && s.vegCount > 0 && s.proteinCount > 0,
      msg: '탄수화물이 좀 많았어요, 다음엔 조금 줄여봐요' },
    { score: 290 + s.highCarbCount * 20,
      cond: s.highCarbCount >= 2 && s.proteinCount > 0 && s.vegCount === 0,
      msg: '탄수화물이 좀 많았어요, 채소를 곁들여봐요' },
    { score: 285 + s.highCarbCount * 20,
      cond: s.highCarbCount >= 2 && s.vegCount > 0 && s.proteinCount === 0,
      msg: '탄수화물이 좀 많았어요, 단백질을 곁들여봐요' },
    { score: 270 + s.fastCount * 15 + s.highCarbCount,
      cond: s.fastCount >= 1 && s.highCarbCount >= 1,
      msg: '빠르게 먹은 기록과 탄수화물이 많았던 기록이 있어요. 다음 끼니는 조금 천천히 먹어봐요' },
    { score: 265,
      cond: s.alcoholCount > 0,
      msg: '술을 마신 기록이 있어요. 물도 함께 챙겨봐요' },
    { score: 260 + s.highFullnessCount * 15,
      cond: s.highFullnessCount >= 2,
      msg: '포만감이 높은 끼니가 여러 번이에요, 다음엔 조금 가볍게 먹어봐요' },
    { score: 250 + s.fastCount * 15,
      cond: s.fastCount >= 2,
      msg: '빨리 먹은 끼니가 여러 번이에요, 다음엔 조금 천천히 먹어봐요' },
    { score: 250,
      cond: s.lateCount > 0,
      msg: '야식을 먹은 기록이 있어요. 먹고 난 느낌을 메모로 남겨봐요' },
    { score: 245,
      cond: s.greasySpicyCount >= 2,
      msg: `기름지거나 매운 음식을 ${s.greasySpicyCount}번 기록했어요. 다음 끼니는 담백하게 골라봐요` },
    { score: 240,
      cond: s.lowCount > 0 && s.vegCount === 0 && s.proteinCount === 0,
      msg: '식사량이 부족했을 수 있어요, 채소나 단백질을 더 챙겨봐요' },
    { score: 235,
      cond: s.deliveryCount === 1 && s.mealCount === 1,
      msg: '오늘 기록한 한 끼가 배달/외식이에요. 다음 끼니는 집밥 어때요?' },
    { score: 230,
      cond: s.sweetCount > 0 && s.homeCount === 0,
      msg: '당이 조금 있었어요, 다음 끼니는 담백하게 골라봐요' },
  ];

  // 포만감 '적당함'은 입력 기본값이라 직접 고른 항목보다 항상 뒤에 둔다.
  const positives = [
    { score: 200,
      cond: s.slowCount > 0 && s.balancedCount > 0 && s.vegCount > 0 && s.proteinCount > 0,
      msg: '균형 있게 잘 먹었어요' },
    { score: 185,
      cond: s.slowCount > 0 && s.balancedCount > 0,
      msg: '천천히, 적당히 먹었어요' },
    { score: 170,
      cond: s.slowCount > 0,
      msg: '천천히 먹은 끼니가 있었어요, 좋은 습관이에요' },
    { score: 160,
      cond: s.vegCount > 0 && s.proteinCount > 0 && s.lowCarbCount > 0 && s.highCarbCount === 0,
      msg: '채소, 단백질, 탄수화물까지 균형 있게 챙겼어요' },
    { score: 150,
      cond: s.vegCount > 0 && s.proteinCount > 0,
      msg: '채소와 단백질을 모두 챙겼어요' },
    { score: 140,
      cond: s.comfortableCount > 0 && s.balancedCount > 0,
      msg: '속이 편했던 기록과 포만감이 적당했던 기록이 있어요. 다음 끼니도 먹고 난 느낌을 살펴봐요' },
    { score: 130,
      cond: s.comfortableCount > 0,
      msg: `속이 편했던 기록이 ${s.comfortableCount}번 있어요. 그때 먹은 메뉴를 살펴봐요` },
    { score: 120,
      cond: s.proteinCount > 0 && s.vegCount === 0,
      msg: '단백질을 챙겼어요, 채소도 곁들이면 더 좋아요' },
    { score: 120,
      cond: s.vegCount > 0 && s.proteinCount === 0,
      msg: '채소를 챙겼어요, 단백질도 곁들이면 더 좋아요' },
    { score: 110,
      cond: s.balancedCount >= 2,
      msg: `포만감이 적당했던 기록이 ${s.balancedCount}번 있어요. 다음 끼니도 먹고 난 느낌을 살펴봐요` },
    { score: 100,
      cond: s.balancedCount === 1,
      msg: '적당한 포만감으로 먹었어요' },
    { score: 90,
      cond: s.lightCount > 0,
      msg: '산뜻하게 먹었어요' },
  ];

  const message = s.mealCount === 0
    ? pickMessage([discomfort]) ?? `오늘 음료를 ${meals.length}번 기록했어요`
    : pickMessage([discomfort, warnings, positives]) ?? '먹고 나서 느낌을 메모에 남겨봐요';
  return message.replaceAll('오늘', dayCopy);
}

const DRINK_TAG_COPY = {
  caffeine: ['카페인이 있는 음료를', '카페인 없는 음료도'],
  carbonated: ['탄산음료를', '탄산 없는 음료도'],
  sweet: ['당이 있는 음료를', '당 없는 음료도'],
  alcohol: ['술을', '무알코올 음료도'],
};

function watchTagMessage(tag, count, drinkCount) {
  const drinkCopy = DRINK_TAG_COPY[tag.id];
  if (drinkCopy && drinkCount === count) {
    return `이번 주 ${drinkCopy[0]} ${count}번 기록했어요. 다음에는 ${drinkCopy[1]} 골라봐요`;
  }
  return `${tag.label}${josa(tag.label, '이/가')} 이번 주에 ${count}번 나왔어요, 다음 주엔 조금 줄여봐요`;
}

export function flowInsight(weekMeals, counts, streak = 0, period = '이번 주', trackedTags = null) {
  if (!weekMeals.length) return `${period} 기록이 없어요`;
  const s = computeSignals(weekMeals, counts);
  const drinkCounts = countTags(weekMeals.filter((m) => m.slot === '음료'));

  const discomfort = [
    { score: 680 + s.heartburnCount * 20,
      cond: s.heartburnCount >= 2,
      msg: `이번 주 속쓰림을 ${s.heartburnCount}번 기록했어요. 그때 먹은 메뉴와 메모를 살펴봐요` },
    { score: 620 + s.bloatCount * 15,
      cond: s.bloatCount >= 3 && s.fastCount >= 3,
      msg: `이번 주 더부룩함을 ${s.bloatCount}번, 빠른 식사를 ${s.fastCount}번 기록했어요. 그때 먹은 메뉴와 메모를 살펴봐요` },
    { score: 600 + s.bloatCount * 15,
      cond: s.bloatCount >= 2,
      msg: `이번 주 더부룩함을 ${s.bloatCount}번 기록했어요. 그때 먹은 메뉴와 메모를 살펴봐요` },
    { score: 590 + s.stomachacheCount * 15,
      cond: s.stomachacheCount >= 2,
      msg: `이번 주 배아픔을 ${s.stomachacheCount}번 기록했어요. 그때 먹은 메뉴와 메모를 살펴봐요` },
    { score: 540 + s.sleepyCount * 10,
      cond: s.sleepyCount >= 2,
      msg: `이번 주 졸림을 ${s.sleepyCount}번 기록했어요. 먹고 난 느낌을 메모로 남겨봐요` },
  ];

  const warnings = [
    { score: 500 + s.deliveryCount * 15,
      cond: s.deliveryCount >= 5,
      msg: `이번 주 기록한 ${s.mealCount}끼 중 배달/외식이 ${s.deliveryCount}번이에요. 다음 끼니는 집밥 어때요?` },
    { score: 470 + s.deliveryCount * 15,
      cond: s.deliveryCount >= 3,
      msg: `이번 주 배달/외식이 ${s.deliveryCount}번이에요, 집밥이나 간단한 요리로 한두 번 바꿔볼까요` },
    { score: 450 + s.sodiumCount * 15,
      cond: s.sodiumCount >= 4,
      msg: `짠 음식이 이번 주 ${s.sodiumCount}번이에요, 나트륨이 쌓이면 부기로 나타날 수 있어요` },
    { score: 420,
      cond: s.sodiumCount >= 2,
      msg: `짠 음식이 이번 주 ${s.sodiumCount}번 있었어요, 물을 조금 더 챙겨봐요` },
    { score: 400 + s.fastCount * 15,
      cond: s.fastCount >= 5,
      msg: `이번 주 ${s.mealCount}끼 중 ${s.fastCount}끼를 빠르게 먹었어요, 한 끼라도 천천히 먹어봐요` },
    { score: 370 + s.fastCount * 15,
      cond: s.fastCount >= 3,
      msg: `이번 주 ${s.fastCount}끼를 빠르게 먹었어요, 천천히 먹으면 포만감이 더 잘 느껴져요` },
    { score: 350 + s.lateCount * 15,
      cond: s.lateCount >= 4,
      msg: `야식이 이번 주 ${s.lateCount}번이에요, 저녁 식사 시간을 앞당기면 달라질 수 있어요` },
    { score: 320 + s.lateCount * 15,
      cond: s.lateCount >= 2,
      msg: `야식이 이번 주 ${s.lateCount}번 있었어요, 저녁 식사 시간을 조금 앞당겨 볼까요` },
  ];

  // 증상은 줄이라고 권할 수 있는 것이 아니라서 위 불편 신호에서만 다룬다.
  const watchTags = Object.entries(counts)
    .map(([id, count]) => ({ tag: tagById(id), count }))
    .filter(({ tag, count }) => tag?.group === 'watch' && tag.category !== '먹고 나서' && count >= 2)
    .map(({ tag, count }) => ({
      score: 180 + count * 10,
      cond: true,
      msg: watchTagMessage(tag, count, drinkCounts[tag.id] || 0),
    }));

  const findings = [
    { score: 1000,
      cond: s.vegCount >= 4 && s.proteinCount >= 3,
      msg: `이번 주 채소를 ${s.vegCount}번, 단백질을 ${s.proteinCount}번 챙겼어요, 다음 주에도 함께 챙겨봐요` },
    { score: 260 + s.vegCount * 10,
      cond: s.vegCount >= 4,
      msg: `이번 주 채소를 챙긴 기록이 ${s.vegCount}번 있어요. 다음 끼니에도 채소를 곁들여봐요` },
    { score: 240 + s.proteinCount * 10,
      cond: s.proteinCount >= 4,
      msg: `이번 주 단백질을 챙긴 기록이 ${s.proteinCount}번 있어요. 다음 끼니에도 단백질을 챙겨봐요` },
    { score: 190 + s.comfortableCount * 10,
      cond: s.comfortableCount >= 3,
      msg: `이번 주 속이 편했던 기록이 ${s.comfortableCount}번 있어요. 그때 먹은 메뉴와 메모를 살펴봐요` },
    ...watchTags,
    { score: 170,
      cond: s.vegCount === 0 && s.mealCount >= 5 && (!trackedTags || trackedTags.includes('veg')),
      msg: '이번 주 채소 태그를 남긴 기록이 없어요. 채소를 먹었다면 해당 기록에 태그를 남겨봐요' },
    // '적당함'은 입력 기본값이라 직접 고른 항목이 하나도 걸리지 않을 때만 보여준다.
    { score: 100,
      cond: s.balancedCount >= 4,
      msg: `포만감이 적당했던 끼니가 ${s.balancedCount}번이에요, 다음 주에도 먹고 난 느낌을 살펴봐요` },
  ];

  const message = (pickMessage([discomfort, warnings, findings]) ?? '아직 눈에 띄는 식습관 특징은 없어요')
    .replaceAll('이번 주', period);
  return period === '이번 주' ? message : message.replaceAll('다음 주에도', '앞으로도').replaceAll('다음 주엔', '앞으로는').replaceAll('다음 주', '앞으로');
}

const MAX_HIGHLIGHTS = 4;

export function getWeekHighlights(weekMeals, counts, streak, period = '이번 주') {
  const s = computeSignals(weekMeals, counts);
  const good = [];
  if (s.comfortableCount >= 4) good.push(`이번 주 속이 편했던 기록이 ${s.comfortableCount}번 있어요`);
  if (s.proteinCount >= 4) good.push(`단백질을 이번 주 ${s.proteinCount}번 챙겼어요`);
  if (s.vegCount >= 4) good.push(`채소를 이번 주 ${s.vegCount}번 챙겼어요`);
  if (s.homeCount >= 4) good.push(`집밥을 이번 주 ${s.homeCount}번 먹었어요`);
  if (s.balancedCount >= 5) good.push(`포만감이 적당했던 끼니가 ${s.balancedCount}번이에요`);

  const watch = [];
  if (s.heartburnCount >= 3) watch.push(`속쓰림이 이번 주 ${s.heartburnCount}번이에요`);
  if (s.bloatCount >= 3) watch.push(`더부룩함이 이번 주 ${s.bloatCount}번이에요`);
  if (s.stomachacheCount >= 3) watch.push(`배아픔이 이번 주 ${s.stomachacheCount}번이에요`);
  if (s.deliveryCount >= 4) watch.push(`배달/외식이 이번 주 ${s.deliveryCount}번이에요`);
  if (s.fastCount >= 4) watch.push(`빠르게 먹은 끼니가 ${s.fastCount}번이에요`);
  if (s.lateCount >= 3) watch.push(`야식이 이번 주 ${s.lateCount}번이에요`);

  if (!good.length && !watch.length && s.mealCount >= 7) good.push(`이번 주 ${s.mealCount}끼 기록했어요`);

  // 좋은 점이 많아도 주의할 점이 잘려 나가지 않도록 자리를 최대 2개 남긴다.
  const goodLimit = MAX_HIGHLIGHTS - Math.min(watch.length, 2);
  const shownGood = good.slice(0, goodLimit);
  return [
    ...shownGood.map((text) => ({ type: 'good', text })),
    ...watch.slice(0, MAX_HIGHLIGHTS - shownGood.length).map((text) => ({ type: 'watch', text })),
  ].map((h) => ({ ...h, text: h.text.replaceAll('이번 주', period) }));
}
