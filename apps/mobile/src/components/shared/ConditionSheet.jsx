import { useState } from 'react';
import { useAppStore, CONDITION_MOODS, CONDITION_NOTE_LIMIT, formatHistoryDate } from '@kkinilog/core';
import { useHistoryBack } from '../../hooks/useHistoryBack';
import BottomSheet from './BottomSheet';

export default function ConditionSheet() {
  const conditionSheet = useAppStore((s) => s.conditionSheet);
  const closeConditionSheet = useAppStore((s) => s.closeConditionSheet);
  const setConditionSheetMood = useAppStore((s) => s.setConditionSheetMood);
  const saveCondition = useAppStore((s) => s.saveCondition);
  const skipCondition = useAppStore((s) => s.skipCondition);
  const appState = useAppStore((s) => s.appState);
  const today = useAppStore((s) => s.today);

  const dateKey = conditionSheet?.date;
  const selectedMood = conditionSheet?.selectedMood ?? null;
  const existing = appState?.dailyNotes?.[dateKey];
  // 오늘 컨디션을 아직 안 남겼을 때만 건너뛸 수 있다. 수정하거나 지난 날짜를 열었으면 취소다.
  const canSkip = !existing?.mood && dateKey === today;

  // 처음 묻는 시트를 뒤로가기로 닫으면 건너뛰기로 처리해 다시 뜨지 않게 한다.
  useHistoryBack(canSkip ? skipCondition : closeConditionSheet);

  const [memo, setMemo] = useState(existing?.memo ?? '');

  if (!conditionSheet) return null;

  function handleSave() {
    if (!selectedMood) return;
    if (!saveCondition(dateKey, selectedMood, memo)) return;
    closeConditionSheet();
  }

  const moodColors = {
    good: 'bg-primary-soft text-primary-dark',
    ok: 'bg-accent-soft text-accent-dark',
    bad: 'bg-coral-soft text-coral-dark',
  };

  return (
    <BottomSheet onClose={canSkip ? skipCondition : closeConditionSheet}>
      <div className="px-4 pb-2">
        <p className="text-center font-bold text-body mb-5">{formatHistoryDate(dateKey, today)} 컨디션은요?</p>

        <div className="flex justify-center gap-4 mb-5">
          {CONDITION_MOODS.map((cfg) => (
            <button
              key={cfg.id}
              type="button"
              onClick={() => setConditionSheetMood(cfg.id)}
              aria-label={cfg.label}
              aria-pressed={selectedMood === cfg.id}
              className={`flex flex-col items-center gap-1 px-5 py-3 rounded-xl border-2 transition-all ${
                selectedMood === cfg.id
                  ? `${moodColors[cfg.id]} border-current scale-105`
                  : 'bg-surface-ui text-soft border-transparent'
              }`}
            >
              <span className="text-[28px] leading-none">{cfg.face}</span>
              <span className="text-caption font-semibold">{cfg.label}</span>
            </button>
          ))}
        </div>

        <div className="relative mb-4">
          <textarea
            className="w-full border border-line rounded-md px-4 py-3 text-body resize-none bg-transparent text-ink outline-none focus:border-primary-dark min-h-[72px] pb-6"
            maxLength={CONDITION_NOTE_LIMIT}
            placeholder="한 줄 메모 (선택)"
            aria-label="컨디션 메모"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
          />
          <span className="absolute bottom-2 right-3 text-caption text-soft pointer-events-none">
            {Array.from(memo).length}/{CONDITION_NOTE_LIMIT}
          </span>
        </div>

        <div className="flex gap-3">
          {!canSkip ? (
            <button
              type="button"
              onClick={closeConditionSheet}
              className="flex-1 min-h-tap rounded-md bg-surface-ui text-muted font-semibold text-caption"
            >
              취소
            </button>
          ) : (
            <button
              type="button"
              onClick={skipCondition}
              className="flex-1 min-h-tap rounded-md bg-surface-ui text-muted font-semibold text-caption"
            >
              건너뛰기
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={!selectedMood}
            className="flex-1 min-h-tap rounded-md bg-primary-dark text-bg font-semibold text-caption shadow-primary disabled:opacity-40"
          >
            저장
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
