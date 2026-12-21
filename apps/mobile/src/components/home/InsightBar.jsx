import { useAppStore, countTags, todayInsight, mealsForDate } from '@kkinilog/core';

export default function InsightBar({ dateKey, dayCopy = '오늘' }) {
  const appState = useAppStore((s) => s.appState);
  const meals = mealsForDate(appState?.meals ?? [], dateKey);
  const counts = countTags(meals);
  const text = todayInsight(meals, counts, dayCopy);

  return (
    <div className="mt-3 px-4 py-4 rounded-lg bg-primary-soft text-primary-dark text-13 font-semibold leading-relaxed">
      {text}
    </div>
  );
}
