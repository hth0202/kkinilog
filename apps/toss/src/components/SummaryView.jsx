import { useState } from 'react';
import { Badge, Button, ProgressBar } from '@toss/tds-mobile';
import {
  useAppStore, mealsForWeekOffset, summaryTagCounts, weekDateKeysByOffset,
  formatWeekLabel, weekTitle, formatHistoryDate, summaryInsight, getWeekHighlights,
  tagById, CONDITION_MOODS,
} from '@kkinilog/core';

export default function SummaryView() {
  const appState = useAppStore((s) => s.appState);
  const today = useAppStore((s) => s.today);
  const dayStartHour = appState?.conditionPromptHour ?? 0;
  const [weekOffset, setWeekOffset] = useState(0);

  const meals = appState?.meals ?? [];
  const trackedTags = appState?.trackedTags ?? [];
  const title = weekTitle(weekOffset);
  const weekMeals = mealsForWeekOffset(meals, weekOffset, dayStartHour);
  const foodMeals = weekMeals.filter((m) => m.slot !== '음료');
  const { tracked: weekCounts, signals } = summaryTagCounts(weekMeals, trackedTags);
  const highlights = getWeekHighlights(weekMeals, signals, 0, title);
  const insightText = summaryInsight({
    meals, dailyNotes: appState?.dailyNotes, trackedTags, weekOffset, dayStartHour,
  });

  const topTags = Object.entries(weekCounts)
    .map(([id, count]) => ({ ...tagById(id), count }))
    .filter((t) => t.id && t.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
  const maxCount = Math.max(1, ...topTags.map((t) => t.count));

  const weekConditions = weekDateKeysByOffset(weekOffset, dayStartHour)
    .reverse()
    .map((dk) => ({ dateKey: dk, note: appState?.dailyNotes?.[dk] }))
    .filter(({ note }) => note?.mood);

  const metrics = [
    { value: foodMeals.length, label: '기록한 끼니', color: '#1b64da' },
    { value: weekCounts.veg || 0, label: '채소를 챙긴 끼니', color: '#1b64da', tag: 'veg' },
    { value: foodMeals.filter((m) => m.carbs === '많이').length, label: '탄수화물 많음', color: '#e42939' },
    { value: foodMeals.filter((m) => m.speed === '20분 이내').length, label: '빠른 식사', color: '#e42939' },
    { value: foodMeals.filter((m) => m.fullness === '적당함').length, label: '적당한 포만감', color: '#1b64da' },
  ].filter((m) => !m.tag || trackedTags.includes(m.tag));

  return (
    <div className="toss-section" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="toss-date-row">
        <Button size="small" variant="weak" color="dark" style={{ minHeight: 44, minWidth: 44 }} onClick={() => setWeekOffset((o) => o - 1)}>
          이전 주
        </Button>
        <div style={{ textAlign: 'center' }}>
          <strong style={{ display: 'block', fontSize: 16 }}>{title}</strong>
          <span className="toss-muted">{formatWeekLabel(weekOffset, dayStartHour)}</span>
        </div>
        <Button
          size="small"
          variant="weak"
          color="dark"
          style={{ minHeight: 44, minWidth: 44 }}
          disabled={weekOffset === 0}
          onClick={() => setWeekOffset((o) => o + 1)}
        >
          다음 주
        </Button>
      </div>

      <div className="toss-insight">{insightText}</div>

      <section>
        <strong style={{ display: 'block', fontSize: 16, marginBottom: 10 }}>{title} 요약</strong>
        <div className="toss-metric-grid">
          {metrics.map((m) => (
            <div key={m.label} className="toss-metric-tile">
              <strong style={{ fontSize: 24, color: m.color, lineHeight: 1 }}>{m.value}</strong>
              <span className="toss-muted">{m.label}</span>
            </div>
          ))}
        </div>
      </section>

      <section>
        <strong style={{ display: 'block', fontSize: 16, marginBottom: 10 }}>자주 나온 태그</strong>
        {topTags.length ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {topTags.map((tag) => (
              <div key={tag.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 13, fontWeight: 600 }}>
                  <span>{tag.label}</span>
                  <span style={{ color: tag.group === 'watch' ? '#b91c1c' : '#1d4ed8' }}>{tag.count}회</span>
                </div>
                <ProgressBar progress={tag.count / maxCount} size="normal" color={tag.group === 'watch' ? '#e42939' : '#3182f6'} />
              </div>
            ))}
          </div>
        ) : (
          <p className="toss-muted">
            {trackedTags.length ? '선택한 태그의 기록이 아직 없어요.' : '설정에서 요약에 표시할 태그를 선택해주세요.'}
          </p>
        )}
      </section>

      {highlights.length > 0 && (
        <section>
          <strong style={{ display: 'block', fontSize: 16, marginBottom: 10 }}>{title} 하이라이트</strong>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {highlights.map((h, i) => (
              <div key={i} className="toss-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontSize: 14, fontWeight: 600 }}>{h.text}</span>
                <Badge
                  size="small"
                  variant="weak"
                  color={h.type === 'watch' ? 'red' : 'blue'}
                  style={{
                    fontSize: 12,
                    color: h.type === 'watch' ? '#b91c1c' : '#1d4ed8',
                    backgroundColor: h.type === 'watch' ? '#fee2e2' : '#dbeafe',
                  }}
                >
                  {h.type === 'watch' ? '주의' : '좋음'}
                </Badge>
              </div>
            ))}
          </div>
        </section>
      )}

      {weekConditions.length > 0 && (
        <section>
          <strong style={{ display: 'block', fontSize: 16, marginBottom: 10 }}>{title} 컨디션</strong>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {weekConditions.map(({ dateKey, note }) => {
              const cfg = CONDITION_MOODS.find((c) => c.id === note.mood);
              return (
                <div key={dateKey} className="toss-card" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 20 }}>{cfg?.face}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <span className="toss-muted">{formatHistoryDate(dateKey, today)}</span>
                    {note.memo && <div style={{ fontSize: 14, fontWeight: 600 }}>{note.memo}</div>}
                  </div>
                  <strong style={{ fontSize: 13 }}>{cfg?.label}</strong>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
