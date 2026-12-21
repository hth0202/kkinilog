import { useEffect, useState } from 'react';
import {
  useAppStore, effectiveDateKey, formatDateKey, formatMonthLabel, addMonths, monthKeyFor,
  daysInMonth, weekOffsetOf, weekStartByOffset, weekEndByOffset, formatHomeDate,
} from '@kkinilog/core';
import { useHistoryBack } from '../../hooks/useHistoryBack';

function ChevronLeftIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 18l-6-6 6-6" />
    </svg>
  );
}

function ChevronRightIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 18l6-6-6-6" />
    </svg>
  );
}

export default function WeekPicker({ weekOffset, onChange, onClose }) {
  useHistoryBack(onClose);

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);
  const dayStartHour = useAppStore((s) => s.appState?.conditionPromptHour ?? 0);
  const today = effectiveDateKey(dayStartHour);

  const initialMonth = weekStartByOffset(weekOffset, dayStartHour).slice(0, 7);
  const [pickerMonth, setPickerMonth] = useState(initialMonth);

  const selectedStart = weekStartByOffset(weekOffset, dayStartHour);
  const selectedEnd = weekEndByOffset(weekOffset, dayStartHour);

  function handleDayClick(key) {
    if (key > today) return;
    onChange(weekOffsetOf(key, dayStartHour));
    onClose();
  }

  const [year, month] = pickerMonth.split('-').map(Number);
  const firstDay = new Date(year, month - 1, 1).getDay();
  const total = daysInMonth(pickerMonth);

  const cells = [];
  for (let i = firstDay; i > 0; i--) cells.push(formatDateKey(new Date(year, month - 1, 1 - i)));
  for (let d = 1; d <= total; d++) cells.push(formatDateKey(new Date(year, month - 1, d)));
  let nd = 1;
  while (cells.length < 42) cells.push(formatDateKey(new Date(year, month, nd++)));

  return (
    <>
      <div className="fixed inset-0 z-10" onClick={onClose} />
      <div className="absolute top-full left-3 right-3 z-20 mt-2 px-4 py-3 rounded-xl border border-line/90 bg-surface shadow-sheet">
        <div className="flex items-center justify-between mb-3">
          <strong className="text-body font-bold">{formatMonthLabel(pickerMonth)}</strong>
          <div className="flex items-center gap-1">
            <button
              className="min-h-tap min-w-[44px] text-caption font-semibold text-muted px-2"
              onClick={() => { onChange(0); onClose(); }}
            >오늘</button>
            <button
              aria-label="이전 달"
              className="w-11 h-11 grid place-items-center rounded-sm text-muted"
              onClick={() => setPickerMonth(addMonths(pickerMonth, -1))}
            ><ChevronLeftIcon /></button>
            <button
              className="w-11 h-11 grid place-items-center rounded-sm text-muted disabled:opacity-35"
              disabled={pickerMonth >= monthKeyFor(today)}
              onClick={() => setPickerMonth(addMonths(pickerMonth, 1))}
              aria-label="다음 달"
            ><ChevronRightIcon /></button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-x-0">
          {['일', '월', '화', '수', '목', '금', '토'].map((d) => (
            <div key={d} className="text-center text-caption font-semibold text-soft">{d}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-x-0">
          {cells.map((key) => {
            const inMonth = key.slice(0, 7) === pickerMonth;
            const isFuture = key > today;
            const isInWeek = key >= selectedStart && key <= selectedEnd;
            const isSelectedStart = key === selectedStart;
            const isWeekEnd = key === selectedEnd;
            const isToday = key === today;
            const dow = new Date(`${key}T00:00:00`).getDay();
            const isRowStart = dow === 0;
            const isRowEnd = dow === 6;

            const textClass =
              isSelectedStart ? 'text-bg' :
              isInWeek && !isFuture ? 'text-primary-dark' :
              isInWeek && isFuture ? 'text-primary-dark/60' :
              isToday ? 'text-primary-dark' :
              isFuture ? 'opacity-20' :
              dow === 0 ? (inMonth ? 'text-coral-dark' : 'text-coral-dark/50') :
              dow === 6 ? (inMonth ? 'text-blue-700' : 'text-blue-700/50') :
              !inMonth ? 'text-soft' :
              'text-ink';

            return (
              <div key={key} className="relative h-11 flex items-center justify-center">
                {/* 주간 연속 스트립 — selectedStart는 오른쪽 절반만 */}
                {isInWeek && isSelectedStart && !isWeekEnd && (
                  <div className="absolute inset-y-0 left-1/2 right-0 bg-primary/15" />
                )}
                {isInWeek && !isSelectedStart && (
                  <div className={`absolute inset-y-0 inset-x-0 bg-primary/15
                    ${isRowStart ? 'rounded-l-full' : ''}
                    ${(isWeekEnd || isRowEnd) ? 'rounded-r-full' : ''}
                  `} />
                )}
                <button
                  aria-label={formatHomeDate(key)}
                  aria-pressed={isInWeek}
                  disabled={isFuture}
                  onClick={() => handleDayClick(key)}
                  className={`relative z-10 w-full h-11 grid place-items-center text-caption font-semibold disabled:cursor-default
                    ${isSelectedStart ? 'rounded-full bg-primary-dark' : ''}
                    ${textClass}`}
                >
                  {parseInt(key.slice(-2))}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
