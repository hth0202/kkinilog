import { useRef, useState } from 'react';
import { BottomSheet, Button, ListRow } from '@toss/tds-mobile';
import {
  useAppStore, getPlatform, DEFAULT_TAGS, TRACKED_TAG_LIMIT, APP_VERSION, tagById, formatDateKey,
} from '@kkinilog/core';
import { saveJsonFile, TOSS_LOGIN_ENABLED } from '../adapters/tossPlatform';
import { useBackEvent } from '../adapters/useBackEvent';

const CATEGORIES = ['줄이기', '챙기기', '식사 상황', '먹고 나서'];
const HOURS = Array.from({ length: 24 }, (_, h) => h);

export default function SettingsView() {
  const appState = useAppStore((s) => s.appState);
  const toggleTrackedTag = useAppStore((s) => s.toggleTrackedTag);
  const removeFavorite = useAppStore((s) => s.removeFavorite);
  const setConditionPromptHour = useAppStore((s) => s.setConditionPromptHour);
  const exportBackup = useAppStore((s) => s.exportBackup);
  const importBackup = useAppStore((s) => s.importBackup);
  const showToast = useAppStore((s) => s.showToast);
  const currentUser = useAppStore((s) => s.currentUser);
  const signInWithToss = useAppStore((s) => s.signInWithToss);
  const signOut = useAppStore((s) => s.signOut);
  const deleteAccount = useAppStore((s) => s.deleteAccount);
  const syncStatus = useAppStore((s) => s.syncStatus);
  const syncCloud = useAppStore((s) => s.syncCloud);

  const [tagEditMode, setTagEditMode] = useState(false);
  const [legalModal, setLegalModal] = useState(null); // 'privacy' | 'terms' | null
  const importRef = useRef(null);
  useBackEvent(Boolean(legalModal), () => setLegalModal(null));

  const trackedTags = appState?.trackedTags ?? [];
  const selectedTags = appState?.selectedTags ?? [];
  const favorites = appState?.favorites ?? [];
  const promptHour = appState?.conditionPromptHour ?? 6;
  const isSignedIn = Boolean(currentUser && !currentUser.isAnonymous);

  async function handleExport() {
    try {
      await saveJsonFile(exportBackup(), `kkinilog-backup-${formatDateKey(new Date())}.json`);
      showToast('백업 파일을 저장했어요');
    } catch (err) {
      console.error('백업 저장 실패:', err);
      showToast(err?.code === 'UNSUPPORTED_APP_VERSION'
        ? '토스 앱을 업데이트하면 백업 파일을 저장할 수 있어요'
        : '백업 파일을 저장하지 못했어요. 잠시 후 다시 시도해주세요');
    }
  }

  async function handleImportFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const ok = await getPlatform().confirm({
      title: '백업 파일을 가져올까요?',
      message: '현재 기록에 백업 파일의 기록을 합쳐서 저장해요. (사진 파일은 포함되지 않아요)',
      confirmLabel: '가져오기',
      cancelLabel: '취소',
    });
    if (!ok) return;
    try {
      const result = importBackup(await file.text());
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
    <div className="toss-section" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* 요약 표시 태그 */}
      <section>
        <div className="toss-date-row" style={{ marginBottom: 8 }}>
          <strong style={{ fontSize: 15 }}>요약에 표시 ({trackedTags.length}/{TRACKED_TAG_LIMIT})</strong>
          <Button size="small" variant="weak" color="primary" style={{ minHeight: 44, minWidth: 44 }} onClick={() => setTagEditMode((v) => !v)}>
            {tagEditMode ? '완료' : '편집'}
          </Button>
        </div>
        <p className="toss-muted" style={{ margin: '0 0 12px' }}>
          고른 태그의 횟수를 요약에 보여줘요. 속쓰림, 더부룩함, 배아픔, 졸림은 고르지 않아도 여러 번 기록하면 알려줘요. 자주 함께 나온 기록은 모든 태그에서 찾아요.
        </p>
        {tagEditMode ? (
          CATEGORIES.map((cat) => {
            const tags = DEFAULT_TAGS.filter((t) => selectedTags.includes(t.id) && t.category === cat);
            if (!tags.length) return null;
            return (
              <div key={cat} style={{ marginBottom: 10 }}>
                <span className="toss-label">{cat}</span>
                <div className="toss-chip-row">
                  {tags.map((tag) => (
                    <button
                      key={tag.id}
                      type="button"
                      aria-pressed={trackedTags.includes(tag.id)}
                      onClick={() => toggleTrackedTag(tag.id)}
                      className={`toss-chip ${trackedTags.includes(tag.id) ? (tag.group === 'watch' ? 'active-watch' : 'active-care') : ''}`}
                    >
                      {tag.label}
                    </button>
                  ))}
                </div>
              </div>
            );
          })
        ) : (
          <div className="toss-chip-row">
            {trackedTags.length
              ? trackedTags.map((id) => {
                  const tag = tagById(id);
                  return tag ? (
                    <span key={id} className={`toss-chip ${tag.group === 'watch' ? 'active-watch' : 'active-care'}`}>
                      {tag.label}
                    </span>
                  ) : null;
                })
              : <span className="toss-muted">아직 선택된 항목이 없어요</span>}
          </div>
        )}
      </section>

      {/* 즐겨찾기 */}
      <section>
        <strong style={{ display: 'block', fontSize: 15, marginBottom: 8 }}>즐겨찾기 ({favorites.length}개)</strong>
        <div style={{ border: '1px solid #f2f4f6', borderRadius: 14, overflow: 'hidden' }}>
          {favorites.length ? favorites.map((fav) => (
            <ListRow
              key={fav.id}
              contents={<ListRow.Texts type="2RowTypeA" top={fav.name || fav.title || fav.slot} bottom={fav.slot} />}
              right={
                <Button size="small" variant="weak" color="danger" style={{ minHeight: 44, minWidth: 44 }} onClick={() => { if (removeFavorite(fav.id)) showToast('즐겨찾기에서 삭제했어요'); }}>
                  삭제
                </Button>
              }
            />
          )) : (
            <div style={{ padding: 16 }} className="toss-muted">수정 화면에서 즐겨찾기를 눌러 저장해요</div>
          )}
        </div>
      </section>

      {/* 하루 시작 시간 */}
      <section>
        <strong style={{ display: 'block', fontSize: 15, marginBottom: 8 }}>하루 시작 시간</strong>
        <div className="toss-card toss-date-row">
          <span className="toss-muted">이 시간부터 새 하루가 시작돼요</span>
          <select
            aria-label="하루 시작 시간"
            value={promptHour}
            onChange={(e) => setConditionPromptHour(Number(e.target.value))}
            className="toss-select"
          >
            {HOURS.map((h) => (
              <option key={h} value={h}>{`${String(h).padStart(2, '0')}:00`}</option>
            ))}
          </select>
        </div>
      </section>

      {/* 데이터 백업 */}
      <section>
        <strong style={{ display: 'block', fontSize: 15, marginBottom: 8 }}>데이터 백업</strong>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button size="medium" variant="weak" color="dark" display="block" onClick={handleExport}>
            기록 내보내기
          </Button>
          <Button size="medium" variant="weak" color="dark" display="block" onClick={() => importRef.current?.click()}>
            기록 가져오기
          </Button>
        </div>
        <input ref={importRef} type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={handleImportFile} />
        <p className="toss-muted" style={{ marginTop: 8 }}>
          {TOSS_LOGIN_ENABLED
            ? '끼니, 컨디션, 즐겨찾기, 설정을 파일로 저장하고 다시 불러올 수 있어요. 사진은 담기지 않아요.'
            : '기록은 이 휴대폰에만 저장돼요. 휴대폰을 바꾸거나 토스 앱을 지우면 사라질 수 있으니 가끔 내보내 주세요. 사진은 백업 파일에 담기지 않아요.'}
        </p>
      </section>

      {/* 계정 (토스 로그인 전용) */}
      {TOSS_LOGIN_ENABLED && <section>
        <strong style={{ display: 'block', fontSize: 15, marginBottom: 8 }}>계정</strong>
        {isSignedIn ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="toss-card toss-date-row">
              <strong style={{ fontSize: 14 }}>토스 계정 연결됨</strong>
              <Button size="small" variant="weak" color="dark" style={{ minHeight: 44, minWidth: 44 }} onClick={signOut}>
                로그아웃
              </Button>
            </div>
            <div className="toss-date-row">
              <span className="toss-muted">
                {({ idle: '클라우드 저장 대기 중', pending: '동기화 대기 중', syncing: '동기화 중이에요', synced: '동기화 완료', error: '동기화하지 못했어요' })[syncStatus]}
              </span>
              {syncStatus === 'error' && (
                <Button size="small" variant="weak" color="primary" style={{ minHeight: 44, minWidth: 44 }} onClick={syncCloud}>
                  다시 시도
                </Button>
              )}
            </div>
            <Button size="medium" variant="weak" color="danger" display="block" onClick={deleteAccount}>
              계정 및 클라우드 데이터 영구 삭제
            </Button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Button size="large" color="primary" display="block" onClick={signInWithToss}>
              토스로 로그인하고 클라우드 백업
            </Button>
            <p className="toss-muted" style={{ margin: 0 }}>
              로그인하지 않아도 기기에 저장되며, 원할 때 언제든 토스 로그인으로 동기화할 수 있어요.
            </p>
          </div>
        )}
      </section>}

      {/* 앱 정보 및 약관 (앱 내 인라인 표시 — 외부 링크 없음) */}
      <section>
        <strong style={{ display: 'block', fontSize: 15, marginBottom: 8 }}>앱 정보</strong>
        <div className="toss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="toss-date-row">
            <span className="toss-muted">버전</span>
            <span className="toss-muted">v{APP_VERSION}</span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Button size="small" variant="weak" color="dark" style={{ minHeight: 44, minWidth: 44 }} onClick={() => setLegalModal('privacy')}>
              개인정보처리방침
            </Button>
            <Button size="small" variant="weak" color="dark" style={{ minHeight: 44, minWidth: 44 }} onClick={() => setLegalModal('terms')}>
              이용약관·면책
            </Button>
          </div>
          <p className="toss-muted" style={{ margin: 0 }}>
            끼니록의 요약·분석 문구는 개인 기록 참고용이며 의학적 진단이나 치료 조언을 대체하지 않아요.
          </p>
        </div>
      </section>

      <BottomSheet open={Boolean(legalModal)} onDimmerClick={() => setLegalModal(null)}>
        <div style={{ padding: '20px 16px calc(24px + env(safe-area-inset-bottom))', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <strong style={{ fontSize: 18 }}>
            {legalModal === 'privacy' ? '개인정보처리방침' : '이용약관 및 건강 면책'}
          </strong>
          {legalModal === 'privacy' && !TOSS_LOGIN_ENABLED ? (
            <div className="toss-muted" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <p style={{ margin: 0 }}>1. 수집 항목: 끼니록은 개인정보를 서버로 수집하지 않습니다. 직접 입력한 식사, 컨디션 기록과 식사 사진은 이용자의 휴대폰에만 저장됩니다.</p>
              <p style={{ margin: 0 }}>2. 카메라와 앨범: 식사 사진을 넣을 때만 사용하며, 고른 사진은 외부로 전송하지 않습니다.</p>
              <p style={{ margin: 0 }}>3. 보관 및 파기: 기록은 앱에서 직접 지울 수 있고, 지운 기록은 복구할 수 없습니다. 내보낸 백업 파일은 이용자가 직접 관리합니다.</p>
              <p style={{ margin: 0 }}>4. 제3자 제공: 개인정보를 제3자에게 제공하지 않습니다.</p>
              <p style={{ margin: 0 }}>5. 문의: hth@han-dot.com</p>
            </div>
          ) : legalModal === 'privacy' ? (
            <div className="toss-muted" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <p style={{ margin: 0 }}>1. 수집 항목: 토스 로그인 식별자(userKey), 사용자가 직접 입력한 식사·컨디션 기록 및 식사 사진.</p>
              <p style={{ margin: 0 }}>2. 이용 목적: 개인 식습관 기록 저장, 요약 통계 제공, 기기 간 클라우드 동기화.</p>
              <p style={{ margin: 0 }}>3. 보관 및 파기: 로그인하지 않은 기록은 기기에만 보관됩니다. 클라우드 기록은 설정의 &lsquo;계정 삭제&rsquo; 또는 토스 연결 해제 시 지체 없이 영구 파기됩니다.</p>
              <p style={{ margin: 0 }}>4. 제3자 제공: 외부 광고·마케팅 목적의 제3자 제공은 하지 않습니다.</p>
              <p style={{ margin: 0 }}>5. 문의: hth@han-dot.com</p>
            </div>
          ) : (
            <div className="toss-muted" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <p style={{ margin: 0 }}>1. 끼니록은 개인의 식사·컨디션 기록을 돕는 생활 기록 서비스입니다.</p>
              <p style={{ margin: 0 }}>2. 앱 내 요약·인사이트 문구는 사용자가 입력한 태그·횟수를 단순 집계한 참고 정보이며, 의학적 진단·처방·치료 조언이 아닙니다.</p>
              <p style={{ margin: 0 }}>3. 건강 이상 증상이 있는 경우 반드시 전문 의료인과 상담해 주세요.</p>
              <p style={{ margin: 0 }}>4. 문의: hth@han-dot.com</p>
            </div>
          )}
          <Button size="large" color="primary" display="block" onClick={() => setLegalModal(null)}>
            닫기
          </Button>
        </div>
      </BottomSheet>
    </div>
  );
}
