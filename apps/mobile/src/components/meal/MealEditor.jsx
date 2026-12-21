import { useState } from 'react';
import {
  useAppStore, getPlatform, tagsForSlot, trimMealMemo, trimMealTitle, formatHistoryDate,
} from '@kkinilog/core';
import { useHistoryBack } from '../../hooks/useHistoryBack';
import { useDialog } from '../../hooks/useDialog';
import { useMealPhotos } from './useMealPhotos';
import MealFormBody from './MealFormBody';

export default function MealEditor() {
  const editor = useAppStore((s) => s.editor);
  const closeEditor = useAppStore((s) => s.closeEditor);
  const addMeal = useAppStore((s) => s.addMeal);
  const touchFavorite = useAppStore((s) => s.touchFavorite);
  const appState = useAppStore((s) => s.appState);
  const showToast = useAppStore((s) => s.showToast);
  const openPhotoViewer = useAppStore((s) => s.openPhotoViewer);
  const today = useAppStore((s) => s.today);

  const [draft, setDraft] = useState(() => (editor ? { ...editor, mealTime: editor.mealTime ?? '' } : null));
  const [saving, setSaving] = useState(false);

  const photos = useMealPhotos({ draft, setDraft, showToast });

  useHistoryBack(handleClose);
  const dialogRef = useDialog(handleClose);

  async function handleClose() {
    if (photos.processingRef.current) {
      showToast('사진 처리 중이에요. 완료 후 닫아주세요');
      return false;
    }
    const base = editor ? { ...editor, mealTime: editor.mealTime ?? '' } : null;
    if (JSON.stringify(draft) !== JSON.stringify(base)) {
      const confirmed = await getPlatform().confirm({
        title: '작성을 취소할까요?',
        message: '저장하지 않은 내용이 있어요. 닫으면 사라져요.',
        confirmLabel: '닫기',
        cancelLabel: '계속 작성',
        danger: true,
      });
      if (!confirmed) return false;
    }
    closeEditor();
    return true;
  }

  if (!editor || !draft) return null;

  const meals = appState?.meals ?? [];
  const selectedTags = appState?.selectedTags ?? [];
  const favorites = appState?.favorites ?? [];

  function handleSave() {
    if (photos.processingRef.current || saving) return;
    if (!draft.title.trim()) { showToast('먹은 것을 입력해주세요'); return; }
    setSaving(true);
    const { isNew: _n, ...cleanDraft } = draft;
    const saved = addMeal({
      ...cleanDraft,
      id: cleanDraft.id || crypto.randomUUID(),
      title: trimMealTitle(cleanDraft.title),
      memo: trimMealMemo(cleanDraft.memo),
      mealTime: cleanDraft.mealTime || '',
      date: cleanDraft.date,
      createdAt: cleanDraft.createdAt || Date.now(),
    });
    if (!saved) { setSaving(false); return; }
    photos.photoSession.commit();
    closeEditor();
    showToast('기록했어요');
    setSaving(false);
  }

  function applyFavorite(fav) {
    setDraft((d) => ({
      ...d,
      title: fav.title,
      tags: tagsForSlot(fav.tags, d.slot),
      fullness: fav.fullness,
      carbs: fav.carbs,
      speed: fav.speed,
      memo: fav.memo,
    }));
    touchFavorite(fav.id);
  }

  const favoritesSlot = favorites.length > 0 ? (
    <div>
      <p className="text-caption font-bold text-muted mb-2">즐겨찾기</p>
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4">
        {[...favorites].sort((a, b) => (b.lastUsedAt || 0) - (a.lastUsedAt || 0)).map((fav) => (
          <button
            key={fav.id}
            type="button"
            onClick={() => applyFavorite(fav)}
            className="flex-shrink-0 flex flex-col items-center gap-1 px-3 py-2 rounded-lg bg-surface shadow-float text-center min-w-[72px] min-h-tap"
          >
            <span className="text-caption font-bold text-primary-dark">{fav.slot}</span>
            <span className="text-caption text-muted truncate max-w-[64px]">{fav.name || fav.title}</span>
          </button>
        ))}
      </div>
    </div>
  ) : null;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="끼니 기록"
      tabIndex={-1}
      className="fixed inset-0 z-50 flex flex-col bg-surface-warm"
      onClick={() => photos.menuOpen && photos.setMenuOpen(false)}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 safe-top pb-3 bg-surface-warm/94 backdrop-blur border-b border-line/90 sticky top-0 z-10">
        <div>
          <h2 className="font-bold text-body">끼니 기록</h2>
          <p className="text-caption text-muted">{draft.date ? formatHistoryDate(draft.date, today) : '날짜를 선택해주세요'} · 생각나는 만큼만 적어 주세요</p>
        </div>
        <button type="button" onClick={handleClose} className="w-11 h-11 grid place-items-center text-soft" aria-label="닫기">
          <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>

      <MealFormBody
        draft={draft}
        setDraft={setDraft}
        meals={meals}
        selectedTags={selectedTags}
        today={today}
        photos={photos}
        openPhotoViewer={openPhotoViewer}
        titleId="editor-title"
        memoId="editor-memo"
        photoHeight="clamp(180px, 34dvh, 320px)"
        showOptionalHints
        memoPlaceholder="먹고 난 느낌을 남겨요"
        topSlot={favoritesSlot}
      />

      {/* Save */}
      <div className="px-4 py-3 border-t border-line pb-nav-safe bg-surface-warm/94 backdrop-blur">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || photos.processing}
          className="w-full h-12 rounded-xl bg-primary-dark text-bg font-bold text-body shadow-primary disabled:opacity-60"
        >
          {photos.processing ? '사진 처리 중…' : '저장'}
        </button>
      </div>
    </div>
  );
}
