import { useRef, useEffect } from 'react';

const ITEM_H = 44;
const VISIBLE = 3;
const COL_H = ITEM_H * VISIBLE; // 132px
const PAD = Math.floor(VISIBLE / 2); // items above/below center

function WheelColumn({ items, value, getLabel, onChange, width, label }) {
  const scrollRef = useRef(null);
  const isUserScrolling = useRef(false);
  const programmaticRef = useRef(false);
  const debounceRef = useRef(null);
  const resetTimerRef = useRef(null);

  const idx = Math.max(0, items.indexOf(value));

  // Mount: instant jump
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = idx * ITEM_H;
    return () => {
      clearTimeout(debounceRef.current);
      clearTimeout(resetTimerRef.current);
    };
  }, []);

  // External value change: smooth scroll (onScroll 재트리거 방지)
  useEffect(() => {
    if (!isUserScrolling.current && scrollRef.current) {
      programmaticRef.current = true;
      clearTimeout(resetTimerRef.current);
      scrollRef.current.scrollTo({ top: idx * ITEM_H, behavior: 'smooth' });
      resetTimerRef.current = setTimeout(() => {
        programmaticRef.current = false;
      }, 300);
    }
  }, [value, idx]);

  function onScroll() {
    if (programmaticRef.current) return;
    isUserScrolling.current = true;
    clearTimeout(debounceRef.current);
    clearTimeout(resetTimerRef.current);
    debounceRef.current = setTimeout(() => {
      if (!scrollRef.current) return;
      const i = Math.max(0, Math.min(
        Math.round(scrollRef.current.scrollTop / ITEM_H),
        items.length - 1
      ));
      programmaticRef.current = true;
      scrollRef.current.scrollTo({ top: i * ITEM_H, behavior: 'smooth' });
      onChange(items[i]);
      resetTimerRef.current = setTimeout(() => {
        programmaticRef.current = false;
        isUserScrolling.current = false;
      }, 300);
    }, 100);
  }

  return (
    // Wrapper: clips everything to fixed size
    <div style={{ position: 'relative', width, height: COL_H, overflow: 'hidden', flexShrink: 0 }}>

      {/* Center highlight — behind scroll content */}
      <div style={{
        position: 'absolute', left: 4, right: 4,
        top: ITEM_H * PAD, height: ITEM_H,
        background: '#f2f4f0', borderRadius: 8,
        pointerEvents: 'none', zIndex: 1,
      }} />

      {/* Scroll container — fills wrapper exactly */}
      <div
        ref={scrollRef}
        role="spinbutton"
        tabIndex={0}
        aria-label={`${label} · 방향키로 선택`}
        aria-valuemin={1}
        aria-valuemax={items.length}
        aria-valuenow={idx + 1}
        aria-valuetext={String(getLabel ? getLabel(value) : value)}
        onKeyDown={(e) => {
          if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
          e.preventDefault();
          const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : idx + (e.key === 'ArrowUp' ? -1 : 1);
          isUserScrolling.current = false;
          clearTimeout(debounceRef.current);
          onChange(items[Math.max(0, Math.min(items.length - 1, next))]);
        }}
        onScroll={onScroll}
        style={{
          position: 'absolute', inset: 0,
          overflowY: 'scroll',
          scrollSnapType: 'y mandatory',
          WebkitOverflowScrolling: 'touch',
          scrollbarWidth: 'none',
          zIndex: 2,
        }}
        className="[&::-webkit-scrollbar]:hidden"
      >
        <div style={{ height: ITEM_H * PAD }} />
        {items.map((item) => (
          <div
            key={item}
            style={{ height: ITEM_H, scrollSnapAlign: 'center' }}
            className="flex items-center justify-center text-body font-semibold text-ink tabular-nums whitespace-nowrap"
          >
            {getLabel ? getLabel(item) : item}
          </div>
        ))}
        <div style={{ height: ITEM_H * PAD }} />
      </div>

      {/* Top fade — over scroll content */}
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0,
        height: ITEM_H * PAD,
        background: 'linear-gradient(to bottom, #fff 20%, transparent)',
        pointerEvents: 'none', zIndex: 3,
      }} />
      {/* Bottom fade */}
      <div style={{
        position: 'absolute', bottom: 0, left: 0, right: 0,
        height: ITEM_H * PAD,
        background: 'linear-gradient(to top, #fff 20%, transparent)',
        pointerEvents: 'none', zIndex: 3,
      }} />
    </div>
  );
}

const PERIODS = ['오전', '오후'];
const HOURS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const MINUTES = Array.from({ length: 60 }, (_, i) => i);

function parseTime(t) {
  const [h, m] = (t || '12:00').split(':').map(Number);
  return { period: h < 12 ? '오전' : '오후', hour: h % 12 || 12, minute: m };
}

function toValue({ period, hour, minute }) {
  const h24 = period === '오전' ? (hour === 12 ? 0 : hour) : (hour === 12 ? 12 : hour + 12);
  return `${String(h24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export default function TimePicker({ value, onChange }) {
  const latestRef = useRef(parseTime(value));
  if (value) latestRef.current = parseTime(value);

  if (!value) {
    return (
      <button
        type="button"
        onClick={() => {
          const now = new Date();
          onChange(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`);
        }}
        className="min-h-tap px-3 text-caption font-semibold text-primary-dark"
      >
        입력
      </button>
    );
  }

  const { period, hour, minute } = latestRef.current;

  function emit(patch) {
    const next = { ...latestRef.current, ...patch };
    latestRef.current = next;
    onChange(toValue(next));
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, height: COL_H }}>
        <WheelColumn
          items={PERIODS} value={period} width={52}
          label="오전·오후"
          onChange={(p) => emit({ period: p })}
        />
        <WheelColumn
          items={HOURS} value={hour} width={40}
          label="시"
          onChange={(h) => emit({ hour: h })}
        />
        <span style={{ fontSize: 18, fontWeight: 700, color: '#5f6e59', flexShrink: 0, alignSelf: 'center' }}>:</span>
        <WheelColumn
          items={MINUTES} value={minute} width={44}
          label="분"
          getLabel={(m) => String(m).padStart(2, '0')}
          onChange={(m) => emit({ minute: m })}
        />
      </div>
      <button
        type="button"
        onClick={() => onChange('')}
        className="w-11 h-11 grid place-items-center text-muted flex-shrink-0"
        aria-label="시간 삭제"
      >
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}
