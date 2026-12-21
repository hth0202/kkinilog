# UX 점검 수정 내역

2026-09-27 점검 목록의 번호를 유지합니다. 수정 29개, UI 변경 규모로 보류 2개입니다.
사용자 결정으로 7·10·13·27번은 대상에서 제외했습니다.
후속 요청에 따라 기존 버튼·글자 색상을 복원하고 데스크톱에서도 모바일 화면 폭을 유지했습니다.

| 번호 | 수정 내용 |
| --- | --- |
| 1 | 기기 저장에 실패하면 상태를 변경하지 않고 실패를 반환합니다. 기록 추가·수정·삭제, 즐겨찾기, 컨디션 저장은 성공한 경우에만 화면을 닫거나 성공 메시지를 표시합니다. 실패한 입력과 기존 사진을 유지합니다. |
| 2 | 사진 처리 중 저장을 비활성화합니다. 중복 처리를 막고 처리 상태를 표시합니다. 화면이 사라진 뒤 완료되는 사진도 정리해 미사용 파일이 남지 않게 합니다. |
| 3 | 요약 화면의 추가 버튼은 오늘 날짜를 사용합니다. 홈에서는 현재 보고 있는 날짜를 사용합니다. 작성 화면에 저장 날짜를 표시합니다. |
| 4 | 작성·수정 내용이 바뀐 경우 닫기, Escape, 뒤로가기 전에 폐기 여부를 확인합니다. 취소 후 뒤로가기를 반복해도 입력을 유지하도록 공통 히스토리 처리를 보강했습니다. |
| 5 | 끼니 종류를 바꾸면 해당 종류에서 사용할 수 없는 태그를 제거합니다. 저장과 기존 기록을 불러오는 경로에도 같은 규칙을 적용합니다. |
| 6 | 설정에서 선택한 태그만 요약의 태그 추세와 태그 기반 분석·하이라이트에 반영합니다. 채소 관련 요약 카드도 채소 태그를 선택했을 때 표시합니다. |
| 8 | 과거 날짜의 빈 기록·컨디션 문구와 주간 분석·하이라이트 문구에 선택한 기간을 반영합니다. 과거 주의 한 달 분석도 해당 주까지의 기록을 사용합니다. |
| 9 | 작성·수정 화면에 기본 날짜 입력을 추가했습니다. 빈 날짜, 존재하지 않는 날짜, 미래 날짜, 날짜 변경으로 발생하는 같은 끼니의 중복 저장을 차단합니다. |
| 11 | 과거 컨디션의 건너뛰기는 해당 화면만 닫습니다. 오늘 컨디션의 건너뛰기 상태를 변경하지 않습니다. |
| 12 | 즐겨찾기 추가 시 수정 화면의 현재 음식명·태그·포만감·탄수화물·속도·메모를 저장합니다. 끼니 기록 자체는 저장 버튼을 누를 때 변경됩니다. |
| 14 | 수정 화면에서도 이미 기록한 끼니 버튼을 실제로 비활성화합니다. |
| 15 | 속도 선택지를 ‘20분 이내 / 20분 초과~1시간 미만 / 1시간 이상’으로 연결했습니다. 기존 중간 구간 기록도 새 선택지로 변환합니다. |
| 16 | 기존 시간 선택 화면을 유지하면서 분 선택을 0~59분으로 확장했습니다. 기존 12:10 등의 값을 보존하고 방향키 조작을 지원합니다. |
| 17 | 음료에서도 술 태그를 선택할 수 있습니다. |
| 18 | 속 편함은 더부룩함·속쓰림·배아픔과 동시에 선택되지 않습니다. 서로 다른 불편 증상은 함께 남길 수 있습니다. |
| 19 | 탄수화물 ‘없음’을 탄수화물 균형을 챙긴 근거로 사용하지 않습니다. |
| 20 | 배달/외식 태그에 대한 분석 문구를 배달/외식으로 통일했습니다. 외식을 배달로 단정하지 않습니다. |
| 21 | ‘거의 매 끼니’, ‘대부분’, ‘모두 기록’ 등의 단정 대신 실제 횟수와 전체 끼니 수를 표시합니다. |
| 22 | 음료를 식사 횟수·탄수화물·식사 속도·포만감 집계에서 제외합니다. 음료 태그와 기록은 유지합니다. |
| 23 | 요약 태그를 모두 해제한 빈 배열을 다시 실행해도 그대로 유지합니다. |
| 24 | 요약 태그 5개 한도에 도달하면 추가 선택이 불가능한 이유를 메시지로 안내합니다. |
| 25 | 사진 메뉴를 사진 영역 안에 배치하고 작은 화면에서도 추가·변경·삭제가 잘리지 않도록 크기를 조정했습니다. |
| 26 | 사진 영역 아래에 현재 개수와 5장 한도를 표시합니다. 초과 선택 시 추가할 수 있는 개수를 안내합니다. |
| 28 | 로그인 계정의 설정 화면에 저장 대기·동기화 중·완료·실패를 표시합니다. 사진 업로드 실패도 완료로 표시하지 않으며 실패 시 다시 시도할 수 있습니다. |
| 29 | 작성·수정·검색·컨디션·사진 화면의 키보드 초점을 화면 안에 유지합니다. Escape로 닫고, 시간 선택에 방향키 조작 정보를 제공합니다. |
| 30 | 선택 버튼에 선택 상태를 전달하고 아이콘 버튼·입력에 이름을 추가했습니다. 즐겨찾기 삭제 영역을 44px로 확장하고 알림을 스크린리더에 전달합니다. |
| 31 | 키보드 초점 표시를 추가했습니다. 처음 적용한 대비 개선용 색상 변경은 사용자 요청으로 취소했습니다. 초록 버튼의 흰 글자, 설명·경고 글자 등 기존 색상을 복원했습니다. |
| 32 | 음식명·끼니 종류·태그 이름·메모로 검색할 수 있도록 범위와 안내를 맞췄습니다. 작은 화면에서 검색 입력이 가로로 넘치지 않게 했습니다. |
| 35 | 사용자 후속 요청에 따라 본문 폭을 최대 464px로 제한하고 가운데 정렬했습니다. 하단 내비게이션·작성·수정·검색·컨디션·사진 화면도 같은 폭을 유지합니다. 작은 화면에서는 화면 폭을 채웁니다. |

## UI 변경 규모로 보류한 항목

| 번호 | 보류 이유 |
| --- | --- |
| 33 | 요약 수치·태그·컨디션에서 관련 기록으로 이동하려면 필터된 기록 화면과 이동 흐름을 추가해야 합니다. |
| 34 | 사진 영역의 크기나 위치를 바꾸면 작성 화면의 정보 순서와 레이아웃이 크게 바뀝니다. |

## 후속 디자인 정리 시안 — 현재 미적용

아래 시안은 화면 검증과 빌드를 통과했으나, 검증 중 작업 파일이 수정 전 상태로 되돌아갔습니다. 현재 소스에는 적용되지 않았으며, 동시 작업 여부를 확인하고 있습니다.

- 홈과 검색 결과를 그림자 카드에서 구분선이 있는 기록 목록으로 바꿨습니다.
- 요약 수치 타일을 항목명·값 목록으로 정리하고, 반복되는 ‘패턴’ 배지와 넓은 파스텔 배경을 제거했습니다.
- 작성·수정 화면의 반복 카드 대신 구분선과 여백을 사용합니다. 음식명·메모 입력 테두리와 사진 추가 이름을 표시했습니다.
- 버튼·태그의 둥근 정도를 줄이고 그림자는 팝업에만 사용합니다. 컨디션 선택의 확대 효과와 내비게이션의 유리 효과를 제거했습니다.
- 기존 색상, 최대 464px 모바일 폭, 데스크톱 좌우 여백, 사진 영역의 순서·크기를 유지했습니다.

## 검증

- `node scripts/ux-regression.mjs`: 저장 실패, 날짜·태그·기간·집계, 동기화 상태 등 17개 검증 통과. 기존 색상 유지 결정에 따라 대비 개선용 검증은 제거했습니다.
- `scripts/ux-browser-check.mjs`: 독립된 Chrome 세션에서 저장 실패, 사진 지연·개수 제한·취소, 반복 뒤로가기, 검색, 키보드 조작, 320px 화면 등 기존 22개 검증 통과. 320·390·768·1440px에서 본문·내비게이션·팝업 폭 일치와 가로 넘침도 확인했습니다. 디자인 시안에서는 빈 기록 안내 검증을 추가해 23개를 통과했으나, 현재 소스에는 시안이 적용되지 않았습니다.
- `npm run build`, `git diff --check` 통과.
- 실제 계정의 클라우드 동기화는 이번 검증에 포함하지 않았습니다. 상태 전환은 Firebase를 모의 처리해 확인했으며 화면 검증에서는 Firebase 요청을 차단했습니다.

화면 검증은 Vite 개발 서버와 환경에 설치된 Playwright를 사용합니다. 새 의존성은 추가하지 않았습니다.

```sh
npm run dev -- --host 127.0.0.1 --port 4180
# 다른 터미널에서 실행합니다. Playwright가 패키지로 설치되어 있으면 PLAYWRIGHT_MODULE은 생략합니다.
PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs node scripts/ux-browser-check.mjs
```

## 2026-12-21 기능·UI/UX 점검 및 수정 내역

`@kkinilog/core`, `@kkinilog/toss`, `@kkinilog/mobile` 전반의 단위 테스트·빌드 및 Orca 브라우저(390×844 / 320×568 / 1440×900) 실측 점검에서 확인된 기능 버그와 UI/UX 결함을 수정하고 기록합니다.

### 핵심 기능 수정 (`packages/core`, `apps/toss`, `apps/mobile`)

- **토스/일반 계정 삭제 재인증 및 선삭제 방지** (`packages/core/src/store/appStore.js`, `apps/toss/src/adapters/tossPlatform.js`): `tossPlatform.js`에서 `{ customToken }`만 반환하던 `auth.reauthenticate` 등록을 제거해 `_reauthenticate()`가 `signInWithCustomToken()` 경로를 타도록 수정했습니다. `_reauthenticate()` 자체에도 반환된 `customToken`으로 재로그인하는 방어를 추가했고, `deleteAccount()`에서 토스 계정의 사전 재인증 우회를 제거해 최근 로그인 기준(`RECENT_LOGIN_MS`) 초과 시 클라우드 삭제 전에 재인증합니다. 재인증 취소(`TOSS_AUTH_CANCELLED` 포함) 시 데이터를 삭제하지 않고 종료합니다.
- **백업 JSON 복원 시 삭제 이력(tombstone) 충돌 해결** (`packages/core/src/store/appStore.js`): `mergeById()`를 Last-Write-Wins(`deleted[id] >= updatedAt`) 비교로 바꾸고 `deleteMeal`/`removeFavorite` 삭제 시각을 `Math.max(Date.now(), (target?.updatedAt ?? 0) + 1)`로 기록합니다. `importBackup()`은 복구 대상의 로컬 `deleted` 항목을 제거하고 기존 tombstone보다 큰 `updatedAt`을 부여해 이후 `syncCloud()`에서 클라우드의 오래된 삭제 기록에 밀리지 않게 했습니다.
- **Apple 로그인 계정 충돌 복구 수정** (`packages/core/src/store/appStore.js`): `signInWithApple` 및 `handleRedirectResult`의 `auth/credential-already-in-use` 분기에서 `err.credential` 대신 `OAuthProvider.credentialFromError(err)`를 사용하도록 수정했습니다.
- **토스 저장소·사진 동기화·생명주기** (`apps/toss/src/adapters/tossPlatform.js`, `apps/toss/src/App.jsx`, `apps/toss/src/components/MealFormView.jsx`): 웹 폴백 저장소에서 `localStorage.setItem` 예외를 삼키지 않아 용량 초과 시 롤백이 동작하도록 했고, 네이티브 `Storage` 오류는 콘솔에 남깁니다. `hydrateTossKey()`로 로그인 시 `kkinilog-photos-synced-${uid}`를 복원해 매 실행마다 사진을 재업로드하지 않도록 했습니다. 60초 주기 `refreshToday()`와 오버레이 활성 시 `graniteEvent.addEventListener('backEvent', ...)` 닫기를 연동했습니다. 사진 첨부에는 `optimizePhoto()`·저장 실패 토스트·5장 초과 안내·카메라 전용 `capture` 입력·전체화면 사진 뷰어(중첩 `Escape` 닫기 포함)를 추가했고, 로그인 서버 미설정 오류 문구에서 `VITE_TOSS_AUTH_ENDPOINT` 노출을 제거했습니다.
- **Mobile 설정·닫기·스와이프 가드** (`apps/mobile/capacitor.config.json`, `apps/mobile/src/components/shared/WeekPicker.jsx`, `apps/mobile/src/components/home/HomeTab.jsx`, `apps/mobile/src/components/flow/FlowTab.jsx`): `ios.scheme`을 `"kkinilog"`로, `contentInset`을 `"never"`로 변경했습니다. `WeekPicker`에 `useHistoryBack`과 `Escape` 닫기를 추가했고, 홈·요약 좌우 스와이프에 좌측 24px 엣지 가드를 넣었습니다.

### UI/UX 수정

- **Apps in Toss (`apps/toss`)**: `.toss-overlay` `z-index`를 `100`으로 높이고 오버레이 활성 중 `HomeView`의 `FixedBottomCTA`를 숨겨 검색·수정 화면 위 노출 및 클릭을 막았습니다. `SearchView`·`MealFormView`에 고정 `.toss-overlay-header`·`role="dialog"`·`Escape` 닫기를 추가했습니다. `SearchView` 주의 태그 배지와 `SummaryView` `ProgressBar` 색상을 주의/긍정 그룹과 일치시켰고, `Badge`를 `size="small"`(12px)·고대비 색상으로 교체했습니다. `.toss-muted`(`#4e5968`), `.toss-chip`(최소 44×44px, 14px), `.toss-select`(16px, 44px), 주요 TDS 버튼 `minHeight: 44`를 적용했습니다. 빈 홈 화면의 중복 인사이트 제거, 검색 빈 상태/0건 안내 보강, 약관 시트 `"확인"` → `"닫기"`, 태그 편집 버튼 `aria-pressed` 추가, 사진 뷰어 버튼 고대비(`rgba(255, 255, 255, 0.2)` / `#ffffff`)를 반영했습니다.
- **Mobile / PWA (`apps/mobile`)**: `button { border: 0; }`를 `border-width: 0;`로 고쳐 미선택 태그 칩의 `1px solid` 테두리를 복구했습니다. `MealEditor`의 `autoFocusTitle`을 제거해 열릴 때 `scrollTop === 0`을 유지하고, 사진 슬라이드 화살표에 어두운 반투명 배경(`bg-ink/65`)을 적용했습니다. `body`에 `word-break: keep-all; overflow-wrap: break-word;`를 추가하고, `soft`(`#5f6e59`), `muted`(`#4b5946`), `coral.dark`(`#bd3626`), 주요 버튼 `bg-primary-dark`/`bg-coral-dark`, `ConditionBar` `"수정"`(`opacity-60` 제거)으로 WCAG AA 대비를 맞췄습니다. `11px` 이하 텍스트·`800` 및 비표준 굵기(`650`, `750`)·텍스트 글리프(`‹`, `›`, `×`)를 `text-caption`(12px 이상)·`font-semibold`/`font-bold`·인라인 SVG로 교체하고 상호작용 컨트롤을 44×44px 이상으로 키웠습니다. `ConditionSheet` 메모 입력란을 `text-body`(16px)로 변경해 iOS 자동 확대를 방지했고, 빈 홈 중복 인사이트 숨김과 설정 즐겨찾기 안내(`"수정 화면에서 ★를 눌러 저장해요"`)를 수정했습니다.

### 검증 결과

- `npm test`: 통과 (`scripts/ux-regression.mjs` 34건, `scripts/toss-functions.test.mjs` 4건). 신규 회귀 테스트 3건 추가: 토스 계정 삭제 선 재인증 및 취소 시 삭제 중단, 백업 복원 후 오래된 클라우드 tombstone 병합 유지, Apple 로그인 `OAuthProvider.credentialFromError` 복구.
- `npm run build:all`: `@kkinilog/mobile`, `@kkinilog/toss` 빌드 성공 (사진 뷰어 대비 수정 후 `npm run build:toss` 재빌드 확인).
- Orca 브라우저 실측 (`390×844` / `320×568`):
  - Mobile: 홈·설정에서 `smallText`, `badWeight`, `glyphIcons`, `lowContrast`, `smallTargets`, `noKeepAll`, `overflow` 0건. 미선택 칩 테두리 `1px solid rgb(233, 227, 204)`, `MealEditor` 초기 `scrollTop: 0`, `WeekPicker` `Escape` 닫기, 320px 사진 메뉴(`box.bottom 257 <= menu.bottom 281`, overflow 없음), `ConditionSheet` 메모 `16px`, 빈 홈 중복 인사이트 숨김 확인.
  - Toss: 홈·요약에서 `smallText`, `smallTargets`, `overflow` 0건(320px 포함). `SearchView` 활성 시 `HomeView` CTA 제거 및 `hitInsideOverlay: true`, `MealFormView` 스크롤 시 헤더 `top: 0` 고정, `PhotoViewer` 열기·중첩 `Escape` 닫기 및 `닫기` 버튼 고대비(`rgba(255, 255, 255, 0.2)` / `rgb(255, 255, 255)`), `SummaryView` 주의 태그 `ProgressBar` 빨간색(`rgb(228, 41, 57)`), 로그인 미설정 토스트 안내 문구, 약관 시트 `"닫기"` 버튼, 빈 홈 중복 인사이트 숨김 확인.

### 남은 참고 항목

- Mobile `MealEditor`의 `#editor-title` `<input>` 자체 높이는 `24px`(외부 패딩 카드가 터치 영역 역할)로 측정됩니다.
- Toss 앱을 토스 앱 WebView 밖(일반 브라우저)에서 실행할 때 TDS 내부 `SafeAreaInsets` 초기화로 `TypeError: Cannot read properties of undefined (reading 'safeAreaInsets')` 콘솔 오류가 출력됩니다.
- 실제 토스 샌드박스 로그인/mTLS(`tossAuth`), Firebase Storage 업로드, iOS Capacitor 실기기 검증은 수동 확인이 필요합니다.
