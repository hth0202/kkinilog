import { useEffect, useState } from 'react';
import {
  useAppStore, addDays, formatDateKey, formatHomeDate, formatDateSubLabel,
  formatMonthLabel, addMonths, monthKeyFor, daysInMonth,
} from '@kkinilog/core';
import { useHistoryBack } from '../../hooks/useHistoryBack';

function ChevronLeftIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 18l-6-6 6-6" />
    </svg>
  );
}

function ChevronRightIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 18l6-6-6-6" />
    </svg>
  );
}

function DateCalendarPopover({ viewedDate, today, pickerMonth, setPickerMonth, onSelect, onClose }) {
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
              onClick={() => { setPickerMonth(today.slice(0, 7)); onSelect(today); }}
            >오늘</button>
            <button
              aria-label="이전 달"
              className="w-11 h-11 grid place-items-center rounded-sm text-muted"
              onClick={() => setPickerMonth(addMonths(pickerMonth, -1))}
            ><ChevronLeftIcon className="w-4 h-4" /></button>
            <button
              className="w-11 h-11 grid place-items-center rounded-sm text-muted disabled:opacity-35"
              disabled={pickerMonth >= monthKeyFor(today)}
              onClick={() => setPickerMonth(addMonths(pickerMonth, 1))}
              aria-label="다음 달"
            ><ChevronRightIcon className="w-4 h-4" /></button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1">
          {['일', '월', '화', '수', '목', '금', '토'].map((d) => (
            <div key={d} className="text-center text-caption font-semibold text-soft">{d}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-x-1">
          {cells.map((key) => {
            const inMonth = key.slice(0, 7) === pickerMonth;
            const isFuture = key > today;
            const dow = new Date(`${key}T00:00:00`).getDay();
            const textClass =
              key === viewedDate ? 'bg-primary-dark text-bg' :
              key === today ? 'text-primary-dark' :
              isFuture ? 'opacity-20' :
              dow === 0 ? (inMonth ? 'text-coral-dark' : 'text-coral-dark/50') :
              dow === 6 ? (inMonth ? 'text-blue-700' : 'text-blue-700/50') :
              !inMonth ? 'text-soft' :
              'text-ink';
            return (
              <button
                key={key}
                aria-label={formatHomeDate(key)}
                aria-pressed={key === viewedDate}
                disabled={isFuture}
                onClick={() => onSelect(key)}
                className={`min-h-[44px] w-full grid place-items-center rounded-sm text-caption font-semibold disabled:cursor-default ${textClass}`}
              >
                {parseInt(key.slice(-2))}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}

export default function DateNav() {
  const viewedDate = useAppStore((s) => s.viewedDate);
  const setViewedDate = useAppStore((s) => s.setViewedDate);
  const today = useAppStore((s) => s.today);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerMonth, setPickerMonth] = useState(viewedDate.slice(0, 7));

  const isToday = viewedDate === today;

  function prev() { setViewedDate(addDays(viewedDate, -1)); }
  function next() { if (!isToday) setViewedDate(addDays(viewedDate, 1)); }

  function selectDate(dateKey) {
    setViewedDate(dateKey);
    setPickerOpen(false);
  }

  return (
    <div className="relative grid grid-cols-[44px_1fr_44px] items-center gap-2 min-h-[56px] p-2 rounded-xl">
      <button
        className="w-11 h-11 grid place-items-center rounded-md bg-surface-ui text-ink"
        onClick={prev}
        aria-label="이전 날"
      ><ChevronLeftIcon /></button>

      <button
        className="grid place-items-center min-h-[44px] px-2 rounded-md text-center"
        onClick={() => { setPickerOpen((o) => !o); setPickerMonth(viewedDate.slice(0, 7)); }}
        aria-label="날짜 선택"
      >
        <strong className="block text-body font-bold leading-snug truncate max-w-full">
          {formatHomeDate(viewedDate)}
        </strong>
        <span className="block text-caption text-muted whitespace-nowrap">{formatDateSubLabel(viewedDate, today)}</span>
      </button>

      <button
        className="w-11 h-11 grid place-items-center rounded-md bg-surface-ui text-ink disabled:opacity-30 disabled:cursor-default"
        disabled={isToday}
        onClick={next}
        aria-label="다음 날"
      ><ChevronRightIcon /></button>

      {pickerOpen && (
        <DateCalendarPopover
          viewedDate={viewedDate}
          today={today}
          pickerMonth={pickerMonth}
          setPickerMonth={setPickerMonth}
          onSelect={selectDate}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  );
}
