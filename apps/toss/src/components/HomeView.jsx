import { useState } from 'react';
import { Badge, Button, FixedBottomCTA, ListRow } from '@toss/tds-mobile';
import {
  useAppStore, mealsForDate, tagById, recommendedSlot, availableSlot,
  addDays, formatHomeDate, formatDateSubLabel, formatTimeDisplay, CONDITION_MOODS, todayInsight, countTags,
} from '@kkinilog/core';

export default function HomeView() {
  const appState = useAppStore((s) => s.appState);
  const viewedDate = useAppStore((s) => s.viewedDate);
  const today = useAppStore((s) => s.today);
  const setViewedDate = useAppStore((s) => s.setViewedDate);
  const openEditor = useAppStore((s) => s.openEditor);
  const openMealDetail = useAppStore((s) => s.openMealDetail);
  const openConditionSheet = useAppStore((s) => s.openConditionSheet);
  const openSearch = useAppStore((s) => s.openSearch);
  const searchOpen = useAppStore((s) => s.searchOpen);
  const editor = useAppStore((s) => s.editor);
  const mealDetailId = useAppStore((s) => s.mealDetailId);
  const [dateInputOpen, setDateInputOpen] = useState(false);

  const allMeals = appState?.meals ?? [];
  const meals = mealsForDate(allMeals, viewedDate, appState?.conditionPromptHour);
  const counts = countTags(meals);
  const isToday = viewedDate === today;
  const dayCopy = isToday ? '오늘' : '이날';
  const note = appState?.dailyNotes?.[viewedDate];
  const moodCfg = note?.mood ? CONDITION_MOODS.find((c) => c.id === note.mood) : null;

  const preferred = recommendedSlot(allMeals, viewedDate);
  const canAdd = Boolean(availableSlot(allMeals, preferred, null, viewedDate));

  function handleAdd() {
    if (!canAdd) return;
    const slot = availableSlot(allMeals, preferred, null, viewedDate);
    openEditor({
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      date: viewedDate,
      slot,
      title: '',
      tags: [],
      fullness: '적당함',
      carbs: '보통',
      speed: '모르겠음',
      memo: '',
      photos: [],
      mealTime: '',
    });
  }

  return (
    <div className="toss-section" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* 날짜 이동 */}
      <div className="toss-date-row">
        <Button size="small" variant="weak" color="dark" style={{ minHeight: 44, minWidth: 44 }} onClick={() => setViewedDate(addDays(viewedDate, -1))}>
          이전
        </Button>
        <button
          type="button"
          onClick={() => setDateInputOpen((v) => !v)}
          style={{ border: 0, background: 'transparent', textAlign: 'center', cursor: 'pointer', padding: '4px 8px', minHeight: 44 }}
        >
          <strong style={{ display: 'block', fontSize: 16, color: '#191f28' }}>{formatHomeDate(viewedDate)}</strong>
          <span className="toss-muted">{formatDateSubLabel(viewedDate, today)}</span>
        </button>
        <Button
          size="small"
          variant="weak"
          color="dark"
          style={{ minHeight: 44, minWidth: 44 }}
          disabled={isToday}
          onClick={() => setViewedDate(addDays(viewedDate, 1))}
        >
          다음
        </Button>
      </div>

      {dateInputOpen && (
        <div className="toss-card toss-date-row">
          <span className="toss-muted">날짜 바로 이동</span>
          <input
            type="date"
            max={today}
            value={viewedDate}
            onChange={(e) => {
              if (e.target.value && e.target.value <= today) {
                setViewedDate(e.target.value);
                setDateInputOpen(false);
              }
            }}
            className="toss-select"
          />
          {!isToday && (
            <Button
              size="small"
              variant="weak"
              color="dark"
              style={{ minHeight: 44, minWidth: 44 }}
              onClick={() => { setViewedDate(today); setDateInputOpen(false); }}
            >
              오늘
            </Button>
          )}
        </div>
      )}

      {/* 컨디션 카드 */}
      <button
        type="button"
        onClick={() => openConditionSheet(viewedDate, note?.mood ?? null)}
        className="toss-card"
        style={{ border: 0, textAlign: 'left', width: '100%', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 12 }}
      >
        <span style={{ fontSize: 22 }}>{moodCfg ? moodCfg.face : '🌅'}</span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <strong style={{ display: 'block', fontSize: 14, color: '#191f28' }}>
            {moodCfg ? `${dayCopy} 컨디션: ${moodCfg.label}` : `${dayCopy} 컨디션을 남겨봐요`}
          </strong>
          {note?.memo && (
            <span className="toss-muted" style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {note.memo}
            </span>
          )}
        </span>
        <span className="toss-muted" style={{ fontWeight: 600 }}>{moodCfg ? '수정' : '기록'}</span>
      </button>

      {/* 인사이트 */}
      {meals.length > 0 && (
        <div className="toss-insight">{todayInsight(meals, counts, dayCopy)}</div>
      )}

      {/* 검색 진입 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong style={{ fontSize: 16 }}>
          {dayCopy} 기록 {meals.length}개
        </strong>
        <Button size="small" variant="weak" color="dark" style={{ minHeight: 44, minWidth: 44 }} onClick={openSearch}>
          검색
        </Button>
      </div>

      {/* 끼니 리스트 */}
      {meals.length > 0 ? (
        <div style={{ border: '1px solid #f2f4f6', borderRadius: 16, overflow: 'hidden' }}>
          {meals.map((meal) => {
            const tags = meal.tags.map(tagById).filter(Boolean).slice(0, 3);
            const subParts = [meal.slot];
            if (meal.mealTime) subParts.push(formatTimeDisplay(meal.mealTime));
            if (meal.slot !== '음료') subParts.push(meal.fullness);
            if (meal.photos?.length) subParts.push(`사진 ${meal.photos.length}`);
            return (
              <div key={meal.id} style={{ borderBottom: '1px solid #f2f4f6' }}>
                <ListRow
                  onClick={() => openMealDetail(meal.id)}
                  contents={
                    <ListRow.Texts
                      type="2RowTypeA"
                      top={meal.title || '제목 없음'}
                      bottom={subParts.join(' · ')}
                    />
                  }
                  right={
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end', maxWidth: 140 }}>
                      {tags.map((t) => (
                        <Badge
                          key={t.id}
                          size="small"
                          variant="weak"
                          color={t.group === 'watch' ? 'red' : 'blue'}
                          style={{
                            fontSize: 12,
                            color: t.group === 'watch' ? '#b91c1c' : '#1d4ed8',
                            backgroundColor: t.group === 'watch' ? '#fee2e2' : '#dbeafe',
                          }}
                        >
                          {t.label}
                        </Badge>
                      ))}
                    </div>
                  }
                />
              </div>
            );
          })}
        </div>
      ) : (
        <div className="toss-card" style={{ textAlign: 'center', padding: '28px 16px' }}>
          <strong style={{ display: 'block', fontSize: 16, marginBottom: 6 }}>
            {isToday ? '오늘 첫 끼니를 기록해봐요' : '이날 기록이 없어요'}
          </strong>
          <p className="toss-muted" style={{ margin: 0 }}>
            간단하게 먹은 것만 남겨도 식습관 흐름을 볼 수 있어요.
          </p>
        </div>
      )}

      {!searchOpen && !editor && !mealDetailId && (
        <FixedBottomCTA disabled={!canAdd} onClick={handleAdd}>
          {canAdd ? '끼니 기록하기' : `${dayCopy} 끼니를 다 기록했어요`}
        </FixedBottomCTA>
      )}
    </div>
  );
}
