import {
  MEAL_SLOTS, FULLNESS_OPTIONS, CARB_OPTIONS, SPEED_OPTIONS,
  MEAL_TITLE_LIMIT, MEAL_MEMO_LIMIT, MAX_PHOTOS_PER_MEAL,
  visibleTagsForSlot, slotIsTaken, applyTagToggle, tagsForSlot, characterCount,
} from '@kkinilog/core';
import Chip from '../shared/Chip';
import TimePicker from '../shared/TimePicker';

function Segmented({ options, value, onChange, disabledOptions = [] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          disabled={disabledOptions.includes(opt)}
          aria-pressed={value === opt}
          onClick={() => onChange(opt)}
          className={`min-h-tap min-w-[44px] px-3.5 py-2 rounded-full text-caption font-semibold border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
            value === opt
              ? 'bg-primary-soft text-primary-dark border-primary-soft'
              : 'bg-surface-ui text-muted border-transparent'
          }`}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

function PhotoMenu({ children }) {
  return (
    <div
      className="absolute right-3 z-10 min-w-24 rounded-[14px] bg-surface overflow-hidden"
      style={{ bottom: 12, maxHeight: 'calc(100% - 24px)', overflowY: 'auto', boxShadow: '0 8px 24px rgba(25,31,40,0.18), 0 0 0 1px rgba(0,0,0,0.06)' }}
    >
      {children}
    </div>
  );
}

function PhotoMenuItem({ onClick, icon, label, danger }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-2 w-full min-h-tap px-4 py-2 text-left text-caption font-semibold active:bg-surface-ui ${danger ? 'text-coral-dark border-t border-line' : 'text-ink'}`}
    >
      <span className="text-muted flex-shrink-0">{icon}</span>
      {label}
    </button>
  );
}

function MissingPhoto({ loading }) {
  return (
    <div className="w-full h-full grid place-items-center text-caption text-muted">
      {loading ? '사진을 불러오고 있어요' : '사진을 불러올 수 없어요'}
    </div>
  );
}

const PlusIcon = () => (
  <svg viewBox="0 0 24 24" className="w-[15px] h-[15px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
);
const CameraIcon = () => (
  <svg viewBox="0 0 24 24" className="w-[15px] h-[15px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z" /><circle cx="12" cy="13" r="3" />
  </svg>
);
const GalleryIcon = () => (
  <svg viewBox="0 0 24 24" className="w-[15px] h-[15px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" />
  </svg>
);
const EditIcon = () => (
  <svg viewBox="0 0 24 24" className="w-[15px] h-[15px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 20h4l10.5-10.5a2.8 2.8 0 0 0-4-4L4 16v4Z" />
  </svg>
);
const ChevronLeftIcon = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
);
const ChevronRightIcon = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6" /></svg>
);
const TrashMenuIcon = () => (
  <svg viewBox="0 0 24 24" className="w-[15px] h-[15px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15" />
  </svg>
);

export default function MealFormBody({
  draft,
  setDraft,
  meals,
  selectedTags,
  today,
  photos,
  openPhotoViewer,
  titleId,
  memoId,
  photoHeight,
  autoFocusTitle = false,
  showOptionalHints = false,
  memoPlaceholder = '먹고 나서 어땠는지 남겨요',
  topSlot = null,
}) {
  const {
    photoUrls, photoIdx, setPhotoIdx, menuOpen, setMenuOpen, processing,
    cameraRef, galleryRef, replaceRef, processFiles, handlePhotoRemove,
  } = photos;

  const visibleTags = visibleTagsForSlot(draft.slot, selectedTags);
  const categories = [...new Set(visibleTags.map((t) => t.category))];
  const takenSlots = MEAL_SLOTS.filter((s) => slotIsTaken(meals, s, draft.id, draft.date));
  const memoCount = characterCount(draft.memo);
  const canAddMore = draft.photos.length < MAX_PHOTOS_PER_MEAL;

  function update(field, value) {
    setDraft((d) => ({ ...d, [field]: value, ...(field === 'slot' ? { tags: tagsForSlot(d.tags, value) } : {}) }));
  }

  function toggleTag(id) {
    setDraft((d) => ({ ...d, tags: applyTagToggle(d.tags, id) }));
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
      <label className="flex items-center justify-between text-caption font-bold text-muted">
        기록 날짜
        <input type="date" aria-label="기록 날짜" max={today} value={draft.date} onChange={(e) => update('date', e.target.value)} className="bg-transparent text-ink min-h-tap" />
      </label>

      {topSlot}

      {/* Photo hero */}
      <div
        className={`relative w-full rounded-xl overflow-hidden flex-shrink-0 ${photoUrls.length ? '' : 'border border-dashed border-line bg-surface-strong'}`}
        style={{ height: photoHeight }}
        onClick={(e) => e.stopPropagation()}
      >
        {photoUrls.length > 0 ? (
          <>
            {photoUrls[photoIdx] ? (
              <img
                src={photoUrls[photoIdx]}
                alt="식사 사진"
                className="w-full h-full object-contain cursor-pointer"
                onClick={() => openPhotoViewer(draft.photos, photoIdx)}
              />
            ) : (
              <MissingPhoto loading={photoUrls[photoIdx] === undefined} />
            )}
            {photoUrls.length > 1 && (
              <>
                <span className="absolute top-3 right-3 text-caption font-bold text-white bg-ink/70 px-2 py-0.5 rounded-full tabular-nums pointer-events-none">
                  {photoIdx + 1}/{photoUrls.length}
                </span>
                <button
                  type="button"
                  disabled={photoIdx === 0}
                  onClick={() => setPhotoIdx((i) => Math.max(0, i - 1))}
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 grid place-items-center rounded-full bg-ink/65 border border-white/40 text-white disabled:opacity-25"
                  aria-label="이전 사진"
                ><ChevronLeftIcon /></button>
                <button
                  type="button"
                  disabled={photoIdx === photoUrls.length - 1}
                  onClick={() => setPhotoIdx((i) => Math.min(photoUrls.length - 1, i + 1))}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 grid place-items-center rounded-full bg-ink/65 border border-white/40 text-white disabled:opacity-25"
                  aria-label="다음 사진"
                ><ChevronRightIcon /></button>
              </>
            )}
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="absolute right-3 bottom-3 w-11 h-11 grid place-items-center rounded-full bg-white/[0.92] text-[#3c3f45]"
              style={{ boxShadow: '0 1px 5px rgba(0,0,0,0.22)' }}
              aria-label="사진 편집"
            >
              <EditIcon />
            </button>
            {menuOpen && (
              <PhotoMenu>
                {canAddMore && (
                  <PhotoMenuItem onClick={() => { setMenuOpen(false); cameraRef.current?.click(); }} icon={<CameraIcon />} label="촬영" />
                )}
                {canAddMore && (
                  <PhotoMenuItem onClick={() => { setMenuOpen(false); galleryRef.current?.click(); }} icon={<PlusIcon />} label="추가" />
                )}
                <PhotoMenuItem onClick={() => { setMenuOpen(false); replaceRef.current?.click(); }} icon={<GalleryIcon />} label="변경" />
                <PhotoMenuItem onClick={handlePhotoRemove} icon={<TrashMenuIcon />} label="삭제" danger />
              </PhotoMenu>
            )}
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="absolute inset-0 w-full grid place-items-center"
              aria-label="사진 추가"
            >
              <span className="w-14 h-14 grid place-items-center rounded-[18px] bg-green-soft text-muted pointer-events-none">
                <svg viewBox="0 0 24 24" className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z" /><circle cx="12" cy="13" r="3" />
                </svg>
              </span>
            </button>
            {menuOpen && (
              <PhotoMenu>
                <PhotoMenuItem onClick={() => { setMenuOpen(false); cameraRef.current?.click(); }} icon={<CameraIcon />} label="카메라로 찍기" />
                <PhotoMenuItem onClick={() => { setMenuOpen(false); galleryRef.current?.click(); }} icon={<GalleryIcon />} label="앨범에서 선택" />
              </PhotoMenu>
            )}
          </>
        )}
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const files = Array.from(e.target.files || []); e.target.value = ''; processFiles(files); }} />
        <input ref={galleryRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { const files = Array.from(e.target.files || []); e.target.value = ''; processFiles(files); }} />
        <input ref={replaceRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const files = Array.from(e.target.files || []); e.target.value = ''; processFiles(files, true); }} />
      </div>

      <p className="text-caption text-soft">사진 {draft.photos.length}/{MAX_PHOTOS_PER_MEAL}장{processing ? ' · 처리 중이에요' : ''}</p>

      {/* Slot */}
      <div className="bg-surface rounded-lg p-4 shadow-float">
        <label className="block text-caption font-bold text-muted mb-2">끼니</label>
        <Segmented
          options={MEAL_SLOTS}
          value={draft.slot}
          disabledOptions={takenSlots}
          onChange={(v) => update('slot', v)}
        />
      </div>

      {/* Meal time */}
      <div className="bg-surface rounded-lg p-4 shadow-float">
        <label className="block text-caption font-bold text-muted mb-2">
          먹은 시간 {showOptionalHints && <span className="font-normal text-soft">(선택)</span>}
        </label>
        <TimePicker value={draft.mealTime} onChange={(v) => update('mealTime', v)} />
      </div>

      {/* Title */}
      <div className="bg-surface rounded-lg p-4 shadow-float">
        <label className="block text-caption font-bold text-muted mb-2" htmlFor={titleId}>먹은 것</label>
        <input
          id={titleId}
          className="w-full bg-transparent outline-none text-body text-ink placeholder:text-soft"
          maxLength={MEAL_TITLE_LIMIT}
          placeholder="예: 김밥, 계란국, 샐러드"
          value={draft.title}
          onChange={(e) => update('title', e.target.value)}
          autoComplete="off"
          autoFocus={autoFocusTitle}
        />
        {showOptionalHints && <p className="text-caption text-soft mt-1">여러 개면 쉼표로 이어 적어도 좋아요</p>}
      </div>

      {/* Tags */}
      <div className="bg-surface rounded-lg p-4 shadow-float">
        {categories.map((cat) => (
          <div key={cat} className="mb-3 last:mb-0">
            <p className="text-caption font-bold text-soft mb-2">{cat}</p>
            <div className="flex flex-wrap gap-1.5">
              {visibleTags.filter((t) => t.category === cat).map((tag) => (
                <Chip key={tag.id} tag={tag} active={draft.tags.includes(tag.id)} onClick={() => toggleTag(tag.id)} />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Carbs */}
      {draft.slot !== '음료' && (
        <div className="bg-surface rounded-lg p-4 shadow-float">
          <label className="block text-caption font-bold text-muted mb-2">
            탄수화물 양 {showOptionalHints && <span className="font-normal text-soft">(대략)</span>}
          </label>
          <Segmented options={CARB_OPTIONS} value={draft.carbs} onChange={(v) => update('carbs', v)} />
        </div>
      )}

      {/* Fullness */}
      {draft.slot !== '음료' && (
        <div className="bg-surface rounded-lg p-4 shadow-float">
          <label className="block text-caption font-bold text-muted mb-2">포만감</label>
          <Segmented options={FULLNESS_OPTIONS} value={draft.fullness} onChange={(v) => update('fullness', v)} />
        </div>
      )}

      {/* Speed */}
      {draft.slot !== '음료' && (
        <div className="bg-surface rounded-lg p-4 shadow-float">
          <label className="block text-caption font-bold text-muted mb-2">
            먹는 속도 {showOptionalHints && <span className="font-normal text-soft">(선택)</span>}
          </label>
          <Segmented options={SPEED_OPTIONS} value={draft.speed} onChange={(v) => update('speed', v)} />
        </div>
      )}

      {/* Memo */}
      <div className="bg-surface rounded-lg p-4 shadow-float">
        <label className="block text-caption font-bold text-muted mb-2" htmlFor={memoId}>메모</label>
        <textarea
          id={memoId}
          className="w-full bg-transparent outline-none text-body text-ink placeholder:text-soft resize-none min-h-[80px]"
          maxLength={MEAL_MEMO_LIMIT}
          placeholder={memoPlaceholder}
          value={draft.memo}
          onChange={(e) => update('memo', e.target.value)}
        />
        <p className="text-caption text-soft text-right mt-1">{memoCount}/{MEAL_MEMO_LIMIT}</p>
      </div>
    </div>
  );
}
