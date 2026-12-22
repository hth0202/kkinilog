import { useEffect, useRef, useState } from 'react';
import { Button, FixedBottomCTA, TextArea, TextField } from '@toss/tds-mobile';
import {
  useAppStore, getPlatform, MEAL_SLOTS, FULLNESS_OPTIONS, CARB_OPTIONS, SPEED_OPTIONS,
  MEAL_TITLE_LIMIT, MEAL_MEMO_LIMIT, FAVORITES_LIMIT, MAX_PHOTOS_PER_MEAL,
  visibleTagsForSlot, slotIsTaken, applyTagToggle, tagsForSlot,
  trimMealTitle, trimMealMemo, compressImage, optimizePhoto, putPhoto, deletePhoto, photoErrorMessage,
} from '@kkinilog/core';
import {
  canUseTossMediaBridge, captureTossCamera, pickTossAlbumPhotos,
} from '../adapters/tossPlatform';
import { mediaErrorMessage } from '../adapters/bridgeUtils';

export default function MealFormView({ mode }) {
  const isEdit = mode === 'edit';
  const editor = useAppStore((s) => s.editor);
  const mealDetailId = useAppStore((s) => s.mealDetailId);
  const appState = useAppStore((s) => s.appState);
  const today = useAppStore((s) => s.today);
  const closeEditor = useAppStore((s) => s.closeEditor);
  const closeMealDetail = useAppStore((s) => s.closeMealDetail);
  const addMeal = useAppStore((s) => s.addMeal);
  const updateMeal = useAppStore((s) => s.updateMeal);
  const deleteMeal = useAppStore((s) => s.deleteMeal);
  const addFavorite = useAppStore((s) => s.addFavorite);
  const removeFavorite = useAppStore((s) => s.removeFavorite);
  const touchFavorite = useAppStore((s) => s.touchFavorite);
  const isFavoriteFn = useAppStore((s) => s.isFavorite);
  const showToast = useAppStore((s) => s.showToast);
  const loadPhoto = useAppStore((s) => s.loadPhoto);
  const deletePhotos = useAppStore((s) => s.deletePhotos);
  const setViewedDate = useAppStore((s) => s.setViewedDate);

  const sourceMeal = isEdit
    ? appState?.meals?.find((m) => m.id === mealDetailId)
    : editor;

  const [draft, setDraft] = useState(() =>
    sourceMeal ? structuredClone({ ...sourceMeal, mealTime: sourceMeal.mealTime ?? '' }) : null
  );
  const initialRef = useRef(
    sourceMeal ? JSON.stringify({ ...sourceMeal, mealTime: sourceMeal.mealTime ?? '' }) : null
  );
  const [photoCache, setPhotoCache] = useState({});
  const [photoIdx, setPhotoIdx] = useState(0);
  const [processing, setProcessing] = useState(false);
  const addedPhotosRef = useRef([]);
  const removedPhotosRef = useRef([]);
  const committedRef = useRef(false);
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  const handleCloseRef = useRef(null);

  useEffect(() => {
    if (!sourceMeal?.photos?.length) return;
    sourceMeal.photos.forEach(async (id) => {
      const url = await loadPhoto(id);
      setPhotoCache((c) => ({ ...c, [id]: url }));
    });
  }, [sourceMeal?.id]);

  useEffect(() => {
    return () => {
      if (committedRef.current) {
        deletePhotos(removedPhotosRef.current);
      } else {
        addedPhotosRef.current.forEach((id) => deletePhoto(id));
      }
    };
  }, []);

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (viewerOpen) {
        setViewerOpen(false);
      } else {
        handleCloseRef.current?.();
      }
    }
    function onBackEvent() {
      if (viewerOpen) {
        setViewerOpen(false);
      } else {
        handleCloseRef.current?.();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('kkinilog:toss-close-form', onBackEvent);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('kkinilog:toss-close-form', onBackEvent);
    };
  }, [viewerOpen]);

  if (!sourceMeal || !draft) return null;

  const meals = appState?.meals ?? [];
  const selectedTags = appState?.selectedTags ?? [];
  const favorites = appState?.favorites ?? [];
  const visibleTags = visibleTagsForSlot(draft.slot, selectedTags);
  const categories = [...new Set(visibleTags.map((t) => t.category))];
  const takenSlots = MEAL_SLOTS.filter((s) => slotIsTaken(meals, s, draft.id, draft.date));
  const isFav = isEdit && isFavoriteFn(sourceMeal.id);
  const canAddMore = draft.photos.length < MAX_PHOTOS_PER_MEAL;

  function update(field, value) {
    setDraft((d) => ({ ...d, [field]: value, ...(field === 'slot' ? { tags: tagsForSlot(d.tags, value) } : {}) }));
  }

  function closeNow() {
    if (isEdit) closeMealDetail();
    else closeEditor();
  }

  async function handleClose() {
    if (processing) {
      showToast('사진 처리 중이에요. 완료 후 닫아주세요');
      return;
    }
    if (JSON.stringify(draft) !== initialRef.current) {
      const ok = await getPlatform().confirm({
        title: isEdit ? '수정을 취소할까요?' : '작성을 취소할까요?',
        message: '저장하지 않은 내용이 있어요. 닫으면 사라져요.',
        confirmLabel: '닫기',
        cancelLabel: '계속 작성',
        danger: true,
      });
      if (!ok) return;
    }
    closeNow();
  }
  handleCloseRef.current = handleClose;

  async function attachDataUris(uris) {
    const remaining = MAX_PHOTOS_PER_MEAL - draft.photos.length;
    if (remaining <= 0) return;
    const newIds = [];
    const entries = {};
    for (const dataUrl of uris.slice(0, remaining)) {
      let optimized = dataUrl;
      try {
        optimized = await optimizePhoto(dataUrl);
      } catch (err) {
        showToast(photoErrorMessage(err));
        break;
      }
      const id = `photo-${crypto.randomUUID()}`;
      try {
        await putPhoto(id, optimized);
      } catch (err) {
        showToast(photoErrorMessage(err));
        break;
      }
      addedPhotosRef.current.push(id);
      newIds.push(id);
      entries[id] = optimized;
    }
    if (!newIds.length) return;
    setPhotoCache((c) => ({ ...c, ...entries }));
    setDraft((d) => ({ ...d, photos: [...d.photos, ...newIds] }));
    setPhotoIdx(draft.photos.length);
  }

  async function handleCamera() {
    if (processing || !canAddMore) return;
    if (!canUseTossMediaBridge()) {
      cameraInputRef.current?.click();
      return;
    }
    setProcessing(true);
    try {
      const uri = await captureTossCamera();
      if (uri) await attachDataUris([uri]);
    } catch (err) {
      const message = mediaErrorMessage(err, '카메라');
      if (message) showToast(message);
    } finally {
      setProcessing(false);
    }
  }

  async function handleAlbum() {
    if (processing || !canAddMore) return;
    if (!canUseTossMediaBridge()) {
      fileInputRef.current?.click();
      return;
    }
    setProcessing(true);
    try {
      const uris = await pickTossAlbumPhotos(MAX_PHOTOS_PER_MEAL - draft.photos.length);
      if (uris.length) await attachDataUris(uris);
    } catch (err) {
      const message = mediaErrorMessage(err, '앨범');
      if (message) showToast(message);
    } finally {
      setProcessing(false);
    }
  }

  async function handleFileFallback(files) {
    if (processing || !files.length) return;
    setProcessing(true);
    try {
      const remaining = MAX_PHOTOS_PER_MEAL - draft.photos.length;
      if (files.length > remaining) {
        showToast(`사진은 최대 ${MAX_PHOTOS_PER_MEAL}장까지예요. ${remaining}장만 추가해요`);
      }
      const uris = [];
      for (const file of files.slice(0, remaining)) {
        try {
          uris.push(await compressImage(file));
        } catch (err) {
          showToast(photoErrorMessage(err));
          break;
        }
      }
      if (uris.length) await attachDataUris(uris);
    } finally {
      setProcessing(false);
    }
  }

  async function handleRemovePhoto() {
    const ok = await getPlatform().confirm({
      title: '사진을 삭제할까요?',
      message: '이 사진을 기록에서 삭제해요.',
      confirmLabel: '삭제',
      cancelLabel: '취소',
      danger: true,
    });
    if (!ok) return;
    removedPhotosRef.current.push(draft.photos[photoIdx]);
    setDraft((d) => ({ ...d, photos: d.photos.filter((_, i) => i !== photoIdx) }));
    setPhotoIdx((i) => Math.max(0, i - 1));
  }

  function handleSave() {
    if (processing) return;
    const title = trimMealTitle(draft.title);
    if (!title) {
      showToast('먹은 것을 입력해주세요');
      return;
    }
    const { isNew: _n, ...clean } = draft;
    const payload = { ...clean, title, memo: trimMealMemo(clean.memo), mealTime: clean.mealTime || '' };
    const saved = isEdit ? updateMeal(draft.id, payload) : addMeal(payload);
    if (!saved) return;
    committedRef.current = true;
    if (!isEdit) setViewedDate(payload.date);
    closeNow();
    showToast(isEdit ? '저장했어요' : '기록했어요');
  }

  async function handleDelete() {
    const ok = await getPlatform().confirm({
      title: '이 기록을 삭제할까요?',
      message: '삭제한 내용은 되돌릴 수 없어요.',
      confirmLabel: '삭제',
      cancelLabel: '취소',
      danger: true,
    });
    if (!ok) return;
    if (!deleteMeal(sourceMeal.id)) return;
    removedPhotosRef.current.push(...sourceMeal.photos, ...draft.photos);
    committedRef.current = true;
    closeNow();
    showToast('삭제했어요');
  }

  function handleFavorite() {
    if (isFav) {
      const fav = appState.favorites.find((f) => f.fromMealId === sourceMeal.id);
      if (fav && removeFavorite(fav.id)) showToast('즐겨찾기에서 삭제했어요');
      return;
    }
    if (favorites.length >= FAVORITES_LIMIT) {
      showToast(`즐겨찾기는 최대 ${FAVORITES_LIMIT}개까지 저장할 수 있어요`);
      return;
    }
    const title = trimMealTitle(draft.title);
    if (!title) {
      showToast('먹은 것을 입력해주세요');
      return;
    }
    const ok = addFavorite({
      id: crypto.randomUUID(),
      fromMealId: sourceMeal.id,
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
    if (ok) showToast('즐겨찾기에 저장했어요');
  }

  const currentPhotoUrl = draft.photos.length ? photoCache[draft.photos[photoIdx]] : null;
  const photoMissing = draft.photos.length > 0 && currentPhotoUrl === null;

  return (
    <div className="toss-overlay" role="dialog" aria-modal="true" aria-label={isEdit ? '끼니 수정' : '끼니 기록'}>
      <div className="toss-overlay-header">
        <strong style={{ fontSize: 18 }}>{isEdit ? `${draft.slot} 기록 수정` : '새 끼니 기록'}</strong>
        <div style={{ display: 'flex', gap: 6 }}>
          {isEdit && (
            <Button size="small" variant="weak" color={isFav ? 'primary' : 'dark'} style={{ minHeight: 44, minWidth: 44 }} onClick={handleFavorite}>
              {isFav ? '즐겨찾기됨' : '즐겨찾기'}
            </Button>
          )}
          <Button size="small" variant="weak" color="dark" style={{ minHeight: 44, minWidth: 44 }} onClick={handleClose}>
            닫기
          </Button>
        </div>
      </div>
      <div className="toss-overlay-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

        <div className="toss-date-row">
          <span className="toss-label" style={{ margin: 0 }}>기록 날짜</span>
          <input
            type="date"
            max={today}
            value={draft.date}
            onChange={(e) => update('date', e.target.value)}
            className="toss-select"
          />
        </div>

        {!isEdit && favorites.length > 0 && (
          <div>
            <span className="toss-label">즐겨찾기에서 불러오기</span>
            <div className="toss-chip-row">
              {[...favorites].sort((a, b) => (b.lastUsedAt || 0) - (a.lastUsedAt || 0)).map((fav) => (
                <button
                  key={fav.id}
                  type="button"
                  className="toss-chip"
                  onClick={() => {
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
                  }}
                >
                  {fav.slot} · {fav.name || fav.title}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 사진 */}
        <div>
          <span className="toss-label">사진 ({draft.photos.length}/{MAX_PHOTOS_PER_MEAL})</span>
          <div className="toss-photo-box">
            {currentPhotoUrl ? (
              <button
                type="button"
                aria-label="사진 크게 보기"
                onClick={() => setViewerOpen(true)}
                style={{ width: '100%', height: '100%', border: 0, padding: 0, background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <img src={currentPhotoUrl} alt="식사 사진" />
              </button>
            ) : (
              <span className="toss-muted">
                {photoMissing
                  ? '이 휴대폰에 없는 사진이에요'
                  : draft.photos.length ? '사진을 불러오고 있어요' : '식사 사진을 남길 수 있어요'}
              </span>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
            {canAddMore && (
              <>
                <Button size="small" variant="weak" color="dark" style={{ minHeight: 44, minWidth: 44 }} disabled={processing} onClick={handleCamera}>
                  카메라 촬영
                </Button>
                <Button size="small" variant="weak" color="dark" style={{ minHeight: 44, minWidth: 44 }} disabled={processing} onClick={handleAlbum}>
                  앨범 선택
                </Button>
              </>
            )}
            {draft.photos.length > 1 && (
              <>
                <Button size="small" variant="weak" color="dark" style={{ minHeight: 44, minWidth: 44 }} disabled={photoIdx === 0} onClick={() => setPhotoIdx((i) => Math.max(0, i - 1))}>
                  이전 사진
                </Button>
                <Button size="small" variant="weak" color="dark" style={{ minHeight: 44, minWidth: 44 }} disabled={photoIdx === draft.photos.length - 1} onClick={() => setPhotoIdx((i) => Math.min(draft.photos.length - 1, i + 1))}>
                  다음 사진
                </Button>
              </>
            )}
            {draft.photos.length > 0 && (
              <Button size="small" variant="weak" color="danger" style={{ minHeight: 44, minWidth: 44 }} disabled={processing} onClick={handleRemovePhoto}>
                사진 삭제
              </Button>
            )}
          </div>
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            style={{ display: 'none' }}
            onChange={(e) => {
              const files = Array.from(e.target.files || []);
              e.target.value = '';
              handleFileFallback(files);
            }}
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            style={{ display: 'none' }}
            onChange={(e) => {
              const files = Array.from(e.target.files || []);
              e.target.value = '';
              handleFileFallback(files);
            }}
          />
        </div>

        {/* 끼니 */}
        <div>
          <span className="toss-label">끼니</span>
          <div className="toss-chip-row">
            {MEAL_SLOTS.map((slot) => (
              <button
                key={slot}
                type="button"
                disabled={takenSlots.includes(slot)}
                onClick={() => update('slot', slot)}
                className={`toss-chip ${draft.slot === slot ? 'active-care' : ''}`}
                style={{ opacity: takenSlots.includes(slot) ? 0.35 : 1 }}
              >
                {slot}
              </button>
            ))}
          </div>
        </div>

        {/* 먹은 시간 */}
        <div className="toss-date-row">
          <span className="toss-label" style={{ margin: 0 }}>먹은 시간 (선택)</span>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <input
              type="time"
              value={draft.mealTime}
              onChange={(e) => update('mealTime', e.target.value)}
              className="toss-select"
            />
            {draft.mealTime && (
              <Button size="small" variant="weak" color="dark" style={{ minHeight: 44, minWidth: 44 }} onClick={() => update('mealTime', '')}>
                지우기
              </Button>
            )}
          </div>
        </div>

        {/* 먹은 것 */}
        <TextField
          variant="box"
          label="먹은 것"
          labelOption="sustain"
          maxLength={MEAL_TITLE_LIMIT}
          placeholder="예: 김밥, 계란국, 샐러드"
          value={draft.title}
          onChange={(e) => update('title', e.target.value)}
        />

        {/* 태그 */}
        <div>
          {categories.map((cat) => (
            <div key={cat} style={{ marginBottom: 12 }}>
              <span className="toss-label">{cat}</span>
              <div className="toss-chip-row">
                {visibleTags.filter((t) => t.category === cat).map((tag) => {
                  const active = draft.tags.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setDraft((d) => ({ ...d, tags: applyTagToggle(d.tags, tag.id) }))}
                      className={`toss-chip ${active ? (tag.group === 'watch' ? 'active-watch' : 'active-care') : ''}`}
                    >
                      {tag.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {draft.slot !== '음료' && (
          <div>
            <span className="toss-label">탄수화물 양</span>
            <div className="toss-chip-row">
              {CARB_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => update('carbs', opt)}
                  className={`toss-chip ${draft.carbs === opt ? 'active-care' : ''}`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <span className="toss-label">포만감</span>
          <div className="toss-chip-row">
            {FULLNESS_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => update('fullness', opt)}
                className={`toss-chip ${draft.fullness === opt ? 'active-care' : ''}`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        {draft.slot !== '음료' && (
          <div>
            <span className="toss-label">먹는 속도</span>
            <div className="toss-chip-row">
              {SPEED_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => update('speed', opt)}
                  className={`toss-chip ${draft.speed === opt ? 'active-care' : ''}`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        )}

        <TextArea
          variant="box"
          label="메모"
          labelOption="sustain"
          maxLength={MEAL_MEMO_LIMIT}
          placeholder="먹고 난 느낌을 남겨요"
          value={draft.memo}
          onChange={(e) => update('memo', e.target.value)}
        />
      </div>

      {/* 하단 버튼은 오버레이보다 위에 뜨므로 사진 뷰어가 열리면 숨긴다. */}
      {viewerOpen ? null : isEdit ? (
        <FixedBottomCTA.Double
          leftButton={
            <Button color="danger" variant="weak" disabled={processing} onClick={handleDelete}>
              삭제
            </Button>
          }
          rightButton={
            <Button color="primary" disabled={processing} onClick={handleSave}>
              {processing ? '사진 처리 중…' : '저장'}
            </Button>
          }
        />
      ) : (
        <FixedBottomCTA disabled={processing} onClick={handleSave}>
          {processing ? '사진 처리 중…' : '저장'}
        </FixedBottomCTA>
      )}

      {viewerOpen && currentPhotoUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="사진 보기"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 120,
            background: '#191f28',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', paddingTop: 'max(12px, env(safe-area-inset-top))' }}>
            <Button size="small" variant="weak" color="dark" style={{ minHeight: 44, minWidth: 44, backgroundColor: 'rgba(255,255,255,0.2)', color: '#ffffff' }} onClick={() => setViewerOpen(false)}>
              닫기
            </Button>
            {draft.photos.length > 1 && (
              <span style={{ color: '#f2f4f6', fontSize: 14, fontWeight: 600 }}>
                {photoIdx + 1} / {draft.photos.length}
              </span>
            )}
            <div style={{ width: 56 }} />
          </div>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 8, overflow: 'hidden' }}>
            <img src={currentPhotoUrl} alt={`식사 사진 ${photoIdx + 1}`} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: 8 }} />
          </div>
          {draft.photos.length > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: 12, padding: '16px 16px max(24px, env(safe-area-inset-bottom))' }}>
              <Button size="medium" variant="weak" color="dark" style={{ minHeight: 44, minWidth: 44, backgroundColor: 'rgba(255,255,255,0.2)', color: '#ffffff' }} disabled={photoIdx === 0} onClick={() => setPhotoIdx((i) => Math.max(0, i - 1))}>
                이전 사진
              </Button>
              <Button size="medium" variant="weak" color="dark" style={{ minHeight: 44, minWidth: 44, backgroundColor: 'rgba(255,255,255,0.2)', color: '#ffffff' }} disabled={photoIdx === draft.photos.length - 1} onClick={() => setPhotoIdx((i) => Math.min(draft.photos.length - 1, i + 1))}>
                다음 사진
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
