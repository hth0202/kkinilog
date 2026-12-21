import { MEAL_TITLE_LIMIT, MEAL_MEMO_LIMIT } from '../constants';

export function characterCount(value) {
  return Array.from(String(value ?? '')).length;
}

export function trimMealTitle(value) {
  return String(value ?? '').trim().slice(0, MEAL_TITLE_LIMIT);
}

export function trimMealMemo(value) {
  return Array.from(String(value ?? '').trim()).slice(0, MEAL_MEMO_LIMIT).join('');
}

export function truncateText(value, limit) {
  const letters = Array.from(value);
  return letters.length > limit ? `${letters.slice(0, limit).join('')}...` : value;
}

export function mealTitleItems(title) {
  return String(title ?? '').split(',').map((s) => s.trim()).filter(Boolean);
}

function lastHangulCode(word) {
  const chars = Array.from(String(word ?? ''));
  for (let i = chars.length - 1; i >= 0; i--) {
    const code = chars[i].charCodeAt(0);
    if (code >= 0xAC00 && code <= 0xD7A3) return code;
  }
  return null;
}

export function josa(word, type) {
  const code = lastHangulCode(word);
  const jong = code === null ? 0 : (code - 0xAC00) % 28;
  const hasFinal = jong !== 0;
  switch (type) {
    case '이/가': return hasFinal ? '이' : '가';
    case '을/를': return hasFinal ? '을' : '를';
    case '은/는': return hasFinal ? '은' : '는';
    case '이/': return hasFinal ? '이' : '';
    case '으로/로': return hasFinal && jong !== 8 ? '으로' : '로';
    default: return '';
  }
}
