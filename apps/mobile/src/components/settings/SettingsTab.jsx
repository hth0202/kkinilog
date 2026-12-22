import { useRef, useState } from 'react';
import {
  useAppStore, getPlatform, DEFAULT_TAGS, TRACKED_TAG_LIMIT, APP_VERSION, tagById, formatDateKey,
} from '@kkinilog/core';
import { useHistoryBack } from '../../hooks/useHistoryBack';
import { isNativeCapacitor } from '../../adapters/nativeBridge';
import Chip from '../shared/Chip';

const CATEGORIES = ['줄이기', '챙기기', '식사 상황', '먹고 나서'];
const HOURS = Array.from({ length: 24 }, (_, h) => h);

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15M10 10v7M14 10v7" />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="w-5 h-5 text-soft flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 18l6-6-6-6" />
    </svg>
  );
}

const GoogleIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
  </svg>
);

const AppleIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z"/>
  </svg>
);

export default function SettingsTab() {
  const appState = useAppStore((s) => s.appState);
  const closeSettings = useAppStore((s) => s.closeSettings);
  const toggleTrackedTag = useAppStore((s) => s.toggleTrackedTag);
  const removeFavorite = useAppStore((s) => s.removeFavorite);
  const setConditionPromptHour = useAppStore((s) => s.setConditionPromptHour);
  const exportBackup = useAppStore((s) => s.exportBackup);
  const importBackup = useAppStore((s) => s.importBackup);
  const showToast = useAppStore((s) => s.showToast);
  const currentUser = useAppStore((s) => s.currentUser);
  const signInWithGoogle = useAppStore((s) => s.signInWithGoogle);
  const signInWithApple = useAppStore((s) => s.signInWithApple);
  const signOut = useAppStore((s) => s.signOut);
  const deleteAccount = useAppStore((s) => s.deleteAccount);
  const syncStatus = useAppStore((s) => s.syncStatus);
  const syncCloud = useAppStore((s) => s.syncCloud);
  const showAppleLogin = import.meta.env.VITE_ENABLE_APPLE_LOGIN === '1' || isNativeCapacitor();

  useHistoryBack(closeSettings);

  const [tagEditMode, setTagEditMode] = useState(false);
  const importRef = useRef(null);

  const trackedTags = appState?.trackedTags ?? [];
  const selectedTags = appState?.selectedTags ?? [];
  const favorites = appState?.favorites ?? [];
  const promptHour = appState?.conditionPromptHour ?? 6;
  const isSignedIn = Boolean(currentUser && !currentUser.isAnonymous);

  function handleHourChange(e) {
    const h = Number(e.target.value);
    if (Number.isInteger(h) && h >= 0 && h <= 23) {
      setConditionPromptHour(h);
    }
  }

  function handleExport() {
    try {
      const json = exportBackup();
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kkinilog-backup-${formatDateKey(new Date())}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('백업 파일을 내려받았어요');
    } catch {
      showToast('백업 파일을 만들지 못했어요');
    }
  }

  async function handleImportFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const confirmed = await getPlatform().confirm({
      title: '백업 파일을 가져올까요?',
      message: '현재 기록에 백업 파일의 기록을 합쳐서 저장해요. (사진 파일은 포함되지 않아요)',
      confirmLabel: '가져오기',
      cancelLabel: '취소',
    });
    if (!confirmed) return;
    try {
      const text = await file.text();
      const result = importBackup(text);
      if (!result.ok) {
        showToast(result.error);
        return;
      }
      showToast(`끼니 ${result.mealCount}개, 컨디션 ${result.noteCount}개를 합쳤어요`);
    } catch {
      showToast('백업 파일을 읽지 못했어요');
    }
  }

  return (
    <div className="py-2">

      {/* Tracked tags */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <p className="text-caption font-bold text-muted">
            요약에 표시{' '}
            <span className="text-soft font-normal">{trackedTags.length}/{TRACKED_TAG_LIMIT}</span>
          </p>
          <button
            className="min-h-tap min-w-[44px] px-2 text-caption font-semibold text-primary-dark"
            onClick={() => setTagEditMode((v) => !v)}
          >
            {tagEditMode ? '완료' : '편집'}
          </button>
        </div>
        <p className="text-caption text-muted mb-3">
          고른 태그의 횟수를 요약에 보여줘요. 속쓰림, 더부룩함, 배아픔, 졸림은 고르지 않아도 여러 번 기록하면 알려줘요. 자주 함께 나온 기록은 모든 태그에서 찾아요.
        </p>

        {tagEditMode ? (
          <>
            <p className="text-caption text-muted mb-3">최대 {TRACKED_TAG_LIMIT}개, 탭해서 선택·해제해요</p>
            {CATEGORIES.map((cat) => {
              const tags = DEFAULT_TAGS.filter((t) => selectedTags.includes(t.id) && t.category === cat);
              if (!tags.length) return null;
              return (
                <div key={cat} className="mb-3">
                  <p className="text-caption font-bold text-soft mb-2">{cat}</p>
                  <div className="flex flex-wrap gap-2">
                    {tags.map((tag) => (
                      <Chip
                        key={tag.id}
                        tag={tag}
                        active={trackedTags.includes(tag.id)}
                        onClick={() => toggleTrackedTag(tag.id)}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </>
        ) : (
          <div className="flex flex-wrap gap-2 mb-1">
            {trackedTags.length ? (
              trackedTags.map((id) => {
                const tag = tagById(id);
                return tag ? <Chip key={id} tag={tag} active disabled /> : null;
              })
            ) : (
              <span className="text-caption text-muted">아직 선택된 항목이 없어요</span>
            )}
          </div>
        )}
      </div>

      {/* Favorites */}
      <div className="mt-6">
        <p className="text-caption font-bold text-muted mb-2">
          즐겨찾기 <span className="text-soft font-normal">{favorites.length}개</span>
        </p>
        <div className="rounded-lg overflow-hidden border border-line">
          {favorites.length ? (
            favorites.map((fav, i) => (
              <div
                key={fav.id}
                className={`flex items-center gap-3 px-4 py-3 ${i < favorites.length - 1 ? 'border-b border-line' : ''}`}
              >
                <span className="text-caption text-muted font-semibold w-8 flex-shrink-0">{fav.slot}</span>
                <span className="flex-1 text-body text-ink truncate">{fav.name || fav.title || fav.slot}</span>
                <button
                  className="w-11 h-11 flex-shrink-0 grid place-items-center text-coral-dark active:opacity-70"
                  onClick={() => { if (removeFavorite(fav.id)) showToast('즐겨찾기에서 삭제했어요'); }}
                  aria-label={`${fav.name || fav.title || fav.slot} 즐겨찾기 삭제`}
                >
                  <TrashIcon />
                </button>
              </div>
            ))
          ) : (
            <div className="px-4 py-4 text-caption text-muted">수정 화면에서 ★를 눌러 저장해요</div>
          )}
        </div>
      </div>

      {/* Condition settings */}
      <div className="mt-6">
        <p className="text-caption font-bold text-muted mb-2">컨디션 기록</p>
        <div className="rounded-lg overflow-hidden border border-line">
          <div className="flex items-center justify-between px-4 py-1.5 min-h-tap border-b border-line">
            <label htmlFor="day-start-hour" className="text-body">하루 시작 시간</label>
            <select
              id="day-start-hour"
              value={promptHour}
              onChange={handleHourChange}
              aria-label="하루 시작 시간"
              className="min-h-tap px-2 text-caption font-semibold text-primary-dark bg-transparent outline-none cursor-pointer"
            >
              {HOURS.map((h) => (
                <option key={h} value={h}>{`${String(h).padStart(2, '0')}:00`}</option>
              ))}
            </select>
          </div>
          <div className="px-4 py-3 text-caption text-muted">
            이 시간부터 새 하루가 시작돼요. 컨디션도 이 시간 이후 처음 열 때 물어봐요
          </div>
        </div>
      </div>

      {/* Backup */}
      <div className="mt-6">
        <p className="text-caption font-bold text-muted mb-2">데이터 백업</p>
        <div className="rounded-lg overflow-hidden border border-line">
          <button
            type="button"
            className="w-full min-h-tap flex items-center justify-between px-4 py-3 border-b border-line text-left"
            onClick={handleExport}
          >
            <span className="text-body text-ink">기록 내보내기 (JSON)</span>
            <span className="text-caption font-semibold text-primary-dark">내보내기</span>
          </button>
          <button
            type="button"
            className="w-full min-h-tap flex items-center justify-between px-4 py-3 text-left"
            onClick={() => importRef.current?.click()}
          >
            <span className="text-body text-ink">기록 가져오기 (JSON)</span>
            <span className="text-caption font-semibold text-primary-dark">불러오기</span>
          </button>
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleImportFile}
          />
        </div>
        <p className="text-caption text-muted mt-2">
          끼니·컨디션·즐겨찾기·설정을 JSON으로 백업해요. 사진 파일은 백업에 포함되지 않아요.
        </p>
      </div>

      {/* Account */}
      <div className="mt-6">
        <p className="text-caption font-bold text-muted mb-2">계정</p>
        <div className="rounded-lg overflow-hidden border border-line">
          {isSignedIn ? (
            <>
              <div className="flex items-center justify-between px-4 py-3 border-b border-line">
                <span className="text-body text-ink truncate">
                  {currentUser.displayName || currentUser.email}
                </span>
                <button
                  type="button"
                  className="text-caption font-semibold text-muted ml-3 flex-shrink-0 min-h-tap"
                  onClick={signOut}
                >
                  로그아웃
                </button>
              </div>
              <button
                type="button"
                className="w-full min-h-tap flex items-center justify-between px-4 py-3 text-left"
                onClick={deleteAccount}
              >
                <span className="text-caption font-semibold text-coral-dark">계정 삭제</span>
                <span className="text-caption text-soft">모든 클라우드 데이터 영구 삭제</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className={`w-full min-h-tap flex items-center gap-3 px-4 py-3 text-left ${showAppleLogin ? 'border-b border-line' : ''}`}
                onClick={signInWithGoogle}
              >
                <GoogleIcon />
                <span className="text-body">Google로 로그인</span>
              </button>
              {showAppleLogin && (
                <button
                  type="button"
                  className="w-full min-h-tap flex items-center gap-3 px-4 py-3 text-left"
                  onClick={signInWithApple}
                >
                  <AppleIcon />
                  <span className="text-body">Apple로 로그인</span>
                </button>
              )}
            </>
          )}
        </div>
        {isSignedIn && (
          <div className="flex items-center justify-between gap-2 mt-2 text-caption text-muted" role="status">
            <span>{({ idle: '클라우드 저장 대기 중', pending: '기기에 저장했어요 · 클라우드 저장 대기 중', syncing: '기록·사진을 동기화하고 있어요', synced: '기록·사진 동기화 완료', error: '동기화하지 못했어요 · 연결과 저장 공간을 확인해주세요' })[syncStatus]}</span>
            {syncStatus === 'error' && <button type="button" onClick={syncCloud} className="flex-shrink-0 min-h-tap font-semibold text-primary-dark">다시 시도</button>}
          </div>
        )}
      </div>

      {/* App info */}
      <div className="mt-6">
        <p className="text-caption font-bold text-muted mb-2">앱 정보</p>
        <div className="rounded-lg overflow-hidden border border-line">
          <div className="flex items-center justify-between px-4 py-3 border-b border-line">
            <span className="text-body text-ink">버전</span>
            <span className="text-caption text-muted">v{APP_VERSION}</span>
          </div>
          <a
            href={`${import.meta.env.BASE_URL}privacy.html`}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-tap flex items-center justify-between px-4 py-3 border-b border-line text-body text-ink no-underline"
          >
            <span>개인정보처리방침</span>
            <ChevronRightIcon />
          </a>
          <a
            href={`${import.meta.env.BASE_URL}terms.html`}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-tap flex items-center justify-between px-4 py-3 border-b border-line text-body text-ink no-underline"
          >
            <span>이용약관</span>
            <ChevronRightIcon />
          </a>
          <div className="px-4 py-3 text-caption text-muted leading-relaxed space-y-1.5">
            <p>
              로그인하지 않으면 기록과 사진은 이 기기에만 저장돼요. Google 로그인 시 본인 계정 전용 클라우드에 동기화되며 언제든 계정 삭제를 통해 영구 삭제할 수 있어요.
            </p>
            <p>
              끼니록의 요약·분석 문구는 개인 기록을 돌아보기 위한 참고 정보이며, 의학적 진단이나 치료 조언을 대체하지 않아요.
            </p>
          </div>
        </div>
      </div>

    </div>
  );
}
