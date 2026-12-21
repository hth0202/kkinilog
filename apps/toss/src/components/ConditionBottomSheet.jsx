import { useState } from 'react';
import { BottomSheet, Button, TextArea } from '@toss/tds-mobile';
import {
  useAppStore, CONDITION_MOODS, CONDITION_NOTE_LIMIT, formatHistoryDate,
} from '@kkinilog/core';

export default function ConditionBottomSheet() {
  const conditionSheet = useAppStore((s) => s.conditionSheet);
  const closeConditionSheet = useAppStore((s) => s.closeConditionSheet);
  const setConditionSheetMood = useAppStore((s) => s.setConditionSheetMood);
  const saveCondition = useAppStore((s) => s.saveCondition);
  const appState = useAppStore((s) => s.appState);
  const today = useAppStore((s) => s.today);

  const dateKey = conditionSheet?.date;
  const selectedMood = conditionSheet?.selectedMood ?? null;
  const existing = appState?.dailyNotes?.[dateKey];
  const [memo, setMemo] = useState(existing?.memo ?? '');

  if (!conditionSheet) return null;

  function handleSave() {
    if (!selectedMood) return;
    if (!saveCondition(dateKey, selectedMood, memo)) return;
    closeConditionSheet();
  }

  return (
    <BottomSheet open hasTextField onDimmerClick={closeConditionSheet}>
      <div style={{ padding: '20px 16px calc(24px + env(safe-area-inset-bottom))', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <strong style={{ fontSize: 18, textAlign: 'center' }}>
          {formatHistoryDate(dateKey, today)} 컨디션은요?
        </strong>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
          {CONDITION_MOODS.map((cfg) => {
            const active = selectedMood === cfg.id;
            return (
              <button
                key={cfg.id}
                type="button"
                aria-pressed={active}
                onClick={() => setConditionSheetMood(cfg.id)}
                style={{
                  border: active ? '2px solid #3182f6' : '1px solid #e5e8eb',
                  background: active ? '#e8f3ff' : '#ffffff',
                  borderRadius: 14,
                  padding: '14px 8px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 6,
                  cursor: 'pointer',
                }}
              >
                <span style={{ fontSize: 28 }}>{cfg.face}</span>
                <span style={{ fontSize: 14, fontWeight: 600, color: active ? '#1b64da' : '#333d4b' }}>{cfg.label}</span>
              </button>
            );
          })}
        </div>

        <TextArea
          variant="box"
          label="한 줄 메모 (선택)"
          labelOption="sustain"
          maxLength={CONDITION_NOTE_LIMIT}
          placeholder="오늘 컨디션에 대한 메모를 남겨요"
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
        />

        <div style={{ display: 'flex', gap: 8 }}>
          <Button size="large" variant="weak" color="dark" display="block" onClick={closeConditionSheet}>
            취소
          </Button>
          <Button size="large" color="primary" display="block" disabled={!selectedMood} onClick={handleSave}>
            저장
          </Button>
        </div>
      </div>
    </BottomSheet>
  );
}
