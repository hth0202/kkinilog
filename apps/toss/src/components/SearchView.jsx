import { useEffect, useMemo, useState } from 'react';
import { Badge, Button, ListRow, TextField } from '@toss/tds-mobile';
import { useAppStore, dateFromKey, tagById } from '@kkinilog/core';

function formatSearchDate(dateKey) {
  const date = dateFromKey(dateKey);
  const thisYear = new Date().getFullYear();
  const opts = { month: 'long', day: 'numeric', weekday: 'long' };
  if (date.getFullYear() !== thisYear) opts.year = 'numeric';
  return new Intl.DateTimeFormat('ko-KR', opts).format(date);
}

export default function SearchView() {
  const meals = useAppStore((s) => s.appState?.meals ?? []);
  const closeSearch = useAppStore((s) => s.closeSearch);
  const openMealDetail = useAppStore((s) => s.openMealDetail);
  const [query, setQuery] = useState('');
  const [sortOrder, setSortOrder] = useState('newest');
  const mealDetailId = useAppStore((s) => s.mealDetailId);

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key !== 'Escape') return;
      if (useAppStore.getState().mealDetailId || useAppStore.getState().editor) return;
      e.preventDefault();
      closeSearch();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeSearch]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return meals
      .filter((m) =>
        [m.title, m.slot, m.memo, ...m.tags.map((id) => tagById(id)?.label)].some((text) =>
          String(text ?? '').toLowerCase().includes(q)
        )
      )
      .sort((a, b) => {
        const cmp = a.date < b.date ? -1 : a.date > b.date ? 1 : (a.createdAt ?? 0) - (b.createdAt ?? 0);
        return sortOrder === 'newest' ? -cmp : cmp;
      });
  }, [query, meals, sortOrder]);

  const grouped = useMemo(() => {
    const map = new Map();
    results.forEach((meal) => {
      if (!map.has(meal.date)) map.set(meal.date, []);
      map.get(meal.date).push(meal);
    });
    return [...map.entries()];
  }, [results]);

  return (
    <div className="toss-overlay" role="dialog" aria-modal="true" aria-label="기록 검색" aria-hidden={Boolean(mealDetailId) || undefined}>
      <div className="toss-overlay-header">
        <strong style={{ fontSize: 18 }}>기록 검색</strong>
        <Button size="small" variant="weak" color="dark" style={{ minHeight: 44, minWidth: 44 }} onClick={closeSearch}>
          닫기
        </Button>
      </div>
      <div className="toss-overlay-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <TextField
          variant="box"
          label="검색어"
          labelOption="sustain"
          placeholder="먹은 것, 끼니, 태그, 메모로 찾아봐요"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        {query.trim() && results.length > 0 && (
          <div className="toss-date-row">
            <span className="toss-muted">{results.length}개 결과</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <Button
                size="small"
                variant={sortOrder === 'newest' ? 'fill' : 'weak'}
                color={sortOrder === 'newest' ? 'primary' : 'dark'}
                style={{ minHeight: 44, minWidth: 44 }}
                onClick={() => setSortOrder('newest')}
              >
                최신순
              </Button>
              <Button
                size="small"
                variant={sortOrder === 'oldest' ? 'fill' : 'weak'}
                color={sortOrder === 'oldest' ? 'primary' : 'dark'}
                style={{ minHeight: 44, minWidth: 44 }}
                onClick={() => setSortOrder('oldest')}
              >
                오래된 순
              </Button>
            </div>
          </div>
        )}

        {!query.trim() && (
          <p className="toss-muted" style={{ textAlign: 'center', marginTop: 32 }}>
            먹은 것, 끼니, 태그, 메모로 찾아봐요
          </p>
        )}

        {query.trim() && results.length === 0 && (
          <p className="toss-muted" style={{ textAlign: 'center', marginTop: 32 }}>
            검색 결과가 없어요. 다른 키워드로 찾아봐요
          </p>
        )}

        {grouped.map(([dateKey, dayMeals]) => (
          <div key={dateKey}>
            <p className="toss-label">{formatSearchDate(dateKey)}</p>
            <div style={{ border: '1px solid #f2f4f6', borderRadius: 14, overflow: 'hidden' }}>
              {dayMeals.map((meal) => {
                const firstTag = meal.tags.length > 0 ? tagById(meal.tags[0]) : null;
                return (
                  <ListRow
                    key={meal.id}
                    onClick={() => openMealDetail(meal.id)}
                    contents={
                      <ListRow.Texts
                        type="2RowTypeA"
                        top={meal.title || '제목 없음'}
                        bottom={`${meal.slot} · ${meal.fullness}`}
                      />
                    }
                    right={
                      firstTag ? (
                        <Badge
                          size="small"
                          variant="weak"
                          color={firstTag.group === 'watch' ? 'red' : 'blue'}
                          style={{
                            fontSize: 12,
                            color: firstTag.group === 'watch' ? '#b91c1c' : '#1d4ed8',
                            backgroundColor: firstTag.group === 'watch' ? '#fee2e2' : '#dbeafe',
                          }}
                        >
                          {firstTag.label}
                        </Badge>
                      ) : null
                    }
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
