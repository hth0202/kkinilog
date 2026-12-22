import { useState, useEffect, useRef } from 'react';
import {
  useAppStore, getPlatform, FAVORITES_LIMIT, trimMealMemo, trimMealTitle,
} from '@kkinilog/core';
import { useHistoryBack } from '../../hooks/useHistoryBack';
import { useDialog } from '../../hooks/useDialog';
import { useMealPhotos } from './useMealPhotos';
import MealFormBody from './MealFormBody';

export default function MealDetail() {
  const mealDetailId = useAppStore((s) => s.mealDetailId);
  const appState = useAppStore((s) => s.appState);
  const closeMealDetail = useAppStore((s) => s.closeMealDetail);
  const setViewedDate = useAppStore((s) => s.setViewedDate);
  const updateMeal = useAppStore((s) => s.updateMeal);
  const deleteMeal = useAppStore((s) => s.deleteMeal);
  const addFavorite = useAppStore((s) => s.addFavorite);
  const removeFavorite = useAppStore((s) => s.removeFavorite);
  const isFavoriteFn = useAppStore((s) => s.isFavorite);
  const openPhotoViewer = useAppStore((s) => s.openPhotoViewer);
  const showToast = useAppStore((s) => s.showToast);
  const today = useAppStore((s) => s.today);

  const meal = appState?.meals?.find((m) => m.id === mealDetailId);
  const [draft, setDraft] = useState(null);
  const initialRef = useRef(null);

  const photos = useMealPhotos({ draft, setDraft, showToast });

  useHistoryBack(handleClose);
  const dialogRef = useDialog(handleClose, !!meal && !!draft);

  async function handleClose() {
    if (photos.processingRef.current) {
      showToast('사진 처리 중이에요. 완료 후 닫아주세요');
      return false;
    }
    if (JSON.stringify(draft) !== JSON.stringify(initialRef.current)) {
      const confirmed = await getPlatform().confirm({
        title: '수정을 취소할까요?',
        message: '저장하지 않은 내용이 있어요. 닫으면 사라져요.',
        confirmLabel: '닫기',
        cancelLabel: '계속 수정',
        danger: true,
      });
      if (!confirmed) return false;
    }
    closeMealDetail();
    return true;
  }

  useEffect(() => {
    if (meal) {
      const cloned = structuredClone({ ...meal, mealTime: meal.mealTime ?? '' });
      initialRef.current = cloned;
      setDraft(structuredClone(cloned));
      photos.loadExistingPhotos(meal.photos);
    }
  }, [mealDetailId]);

  if (!meal || !draft) return null;

  const isFavorited = isFavoriteFn(meal.id);

  function handleSave() {
    if (photos.processingRef.current) return;
    const title = trimMealTitle(draft.title);
    if (!title) { showToast('먹은 것을 입력해주세요'); return; }
    if (!updateMeal(draft.id, { ...draft, title, memo: trimMealMemo(draft.memo), mealTime: draft.mealTime || '' })) return;
    photos.photoSession.commit();
    if (draft.date !== initialRef.current.date) setViewedDate(draft.date);
    closeMealDetail();
    showToast('저장했어요');
  }

  async function handleDelete() {
    if (photos.processingRef.current) return;
    const confirmed = await getPlatform().confirm({
      title: '이 기록을 삭제할까요?',
      message: '삭제한 내용은 되돌릴 수 없어요.',
      confirmLabel: '삭제',
      cancelLabel: '취소',
      danger: true,
    });
    if (!confirmed) return;
    if (!deleteMeal(meal.id)) return;
    photos.photoSession.commit([...meal.photos, ...draft.photos]);
    closeMealDetail();
    showToast('삭제했어요');
  }

  function handleFavorite() {
    if (isFavorited) {
      const fav = appState.favorites.find((f) => f.fromMealId === meal.id);
      if (fav && removeFavorite(fav.id)) showToast('즐겨찾기에서 삭제했어요');
    } else {
      if (appState.favorites.length >= FAVORITES_LIMIT) {
        showToast(`즐겨찾기는 최대 ${FAVORITES_LIMIT}개까지 저장할 수 있어요`);
        return;
      }
      const title = trimMealTitle(draft.title);
      if (!title) { showToast('먹은 것을 입력해주세요'); return; }
      const saved = addFavorite({
        id: crypto.randomUUID(),
        fromMealId: meal.id,
        name: title.split(',')[0].trim() || draft.slot,
        slot: draft.slot,
        title,
        tags: [...draft.tags],
        fullness: draft.fullness,
        carbs: draft.carbs,
        speed: draft.speed,
        memo: trimMealMemo(draft.memo),
        lastUsedAt: Date.now(),
      });
      if (saved) showToast('즐겨찾기에 저장했어요');
    }
  }

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="끼니 수정"
      tabIndex={-1}
      className="fixed inset-0 z-50 flex flex-col bg-surface-warm"
      onClick={() => photos.menuOpen && photos.setMenuOpen(false)}
    >
      {/* Header — star only, no X (닫기 is in footer) */}
      <div className="flex items-center justify-between px-4 safe-top pb-3 border-b border-line/90 bg-surface-warm/96 backdrop-blur sticky top-0 z-10">
        <div>
          <h2 className="font-bold text-body">{draft.slot} 기록</h2>
          <p className="text-caption text-muted">내용을 바로 수정할 수 있어요</p>
        </div>
        <button
          type="button"
          onClick={handleFavorite}
          className={`w-11 h-11 grid place-items-center rounded-full ${isFavorited ? 'text-accent-dark' : 'text-soft'}`}
          aria-label={isFavorited ? '즐겨찾기 해제' : '즐겨찾기 추가'}
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5" fill={isFavorited ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
          </svg>
        </button>
      </div>

      <MealFormBody
        draft={draft}
        setDraft={setDraft}
        meals={appState?.meals ?? []}
        selectedTags={appState?.selectedTags ?? []}
        today={today}
        photos={photos}
        openPhotoViewer={openPhotoViewer}
        titleId="detail-title"
        memoId="detail-memo"
        photoHeight="clamp(132px, 24dvh, 188px)"
        memoPlaceholder="먹고 나서 어땠는지 남겨요"
      />

      {/* Actions */}
      <div className="flex gap-3 px-4 py-3 border-t border-line pb-nav-safe bg-surface-warm/94 backdrop-blur">
        <button
          type="button"
          onClick={handleDelete}
          disabled={photos.processing}
          className="w-11 h-11 flex-shrink-0 grid place-items-center rounded-lg bg-coral-soft text-coral-dark"
          aria-label="삭제"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15M10 10v7M14 10v7" />
          </svg>
        </button>
        <button type="button" onClick={handleClose} className="flex-1 h-11 rounded-lg bg-surface-ui text-muted font-semibold text-caption">닫기</button>
        <button type="button" onClick={handleSave} disabled={photos.processing} className="flex-1 h-11 rounded-lg bg-primary-dark text-bg font-semibold text-caption shadow-primary disabled:opacity-60">{photos.processing ? '사진 처리 중…' : '저장'}</button>
      </div>
    </div>
  );
}
