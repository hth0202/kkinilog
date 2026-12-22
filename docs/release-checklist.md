# 끼니록 배포 체크리스트 (직접 콘솔에서 할 작업)

코드·보안 규칙·Cloud Functions·앱인토스 TDS 미니앱·iOS Capacitor 준비·테스트는 저장소에 모두 구현되어 있습니다.
아래는 외부 콘솔 계정 권한이 필요해 직접 처리해야 하는 항목들만 순서대로 정리했습니다.

---

## 0. 공통 (출시 전 반드시)

- [x] 법적 문서 3곳의 운영 이메일을 `hth@han-dot.com`으로 반영 완료
  - `apps/mobile/public/privacy.html`
  - `apps/mobile/public/terms.html`
  - `apps/mobile/public/account-deletion.html`
- [ ] 기존 구글 계정 데이터 안전 백업: 배포 직후 웹앱 **설정 > 데이터 백업 > 기록 내보내기 (JSON)**으로 1부 내려받아 보관

---

## 1. Firebase 콘솔 설정 (Firestore v2 + Storage + App Check)

> 기존 구글 계정 데이터(`users/{uid}` 단일 문서 + `users/{uid}/photos/{photoId}`)는 새 규칙 적용 전에도 그대로 동작하며, 규칙을 올린 뒤 로그인하면 **자동으로 월별 분할(v2)로 무손실 마이그레이션**됩니다.

- [ ] **Firestore 보안 규칙 배포**: `firestore.rules` 내용을 Firebase 콘솔 > Firestore > 규칙에 붙여넣기 (또는 `firebase deploy --only firestore:rules`)
- [ ] **Firebase Storage 활성화 + 규칙 배포**:
  - Firebase 콘솔 > Storage > 시작하기 (버킷 생성)
  - `storage.rules` 내용을 Storage > 규칙에 붙여넣기 (또는 `firebase deploy --only storage`)
- [ ] **GCP 예산 알림 설정**: 예상치 못한 과금 방지를 위해 월 예산 알림 등록
- [ ] **App Check 활성화 (선택, 권장)**: reCAPTCHA v3 사이트 키 발급 후 웹 빌드 환경변수 `VITE_RECAPTCHA_SITE_KEY` 설정

---

## 2. 앱인토스(Apps in Toss) 출시

> **현재 기본값은 로그인 없는 버전**입니다. 기록은 기기에만 저장되고 Firebase Blaze 요금제, mTLS 인증서, Functions, 연결 해제 웹훅이 모두 필요 없습니다.
> 이 버전은 ① 콘솔에 미니앱 등록 ② `npm -w @kkinilog/toss run build:ait` ③ `.ait` 업로드 후 콘솔 QR로 확인 ④ 검토 요청 순서로 출시합니다.
> 아래 항목 중 토스 로그인, Firebase, Functions, `.env` 관련 내용은 나중에 `VITE_TOSS_LOGIN=1`로 로그인을 켤 때만 진행합니다.

- [ ] 앱인토스 콘솔에 개인사업자 등록 및 미니앱 생성 (`appName` 확정)
- [ ] 콘솔에서 **토스 로그인** 약관 동의 및 **mTLS 인증서(`_public.crt`, `_private.key`)** 발급
- [ ] Firebase CLI 설치 및 로그인 후 Secrets 등록:
  ```bash
  npm i -g firebase-tools
  firebase login
  firebase use kkinilog
  # PEM 파일 그대로 붙여넣기 (또는 base64 인코딩 값 가능)
  firebase functions:secrets:set TOSS_MTLS_CERT < path/to/client_public.crt
  firebase functions:secrets:set TOSS_MTLS_KEY < path/to/client_private.key
  firebase functions:secrets:set TOSS_DISCONNECT_SECRET
  ```
- [ ] Functions 의존성 설치 및 배포 (Blaze 요금제 필요):
  ```bash
  npm --prefix functions install
  firebase deploy --only functions
  ```
- [ ] 앱인토스 콘솔의 **연결 해제 웹훅 URL**에 배포된 `tossDisconnect` URL과 `TOSS_DISCONNECT_SECRET` 등록
- [ ] `apps/toss/.env` 생성:
  ```env
  VITE_TOSS_APP_NAME=콘솔에_등록한_appName
  VITE_TOSS_AUTH_ENDPOINT=https://asia-northeast3-kkinilog.cloudfunctions.net/tossAuth
  ```
- [ ] `.ait` 번들 생성 및 콘솔 업로드:
  ```bash
  npm -w @kkinilog/toss run build:ait
  ```
- [ ] 콘솔 QR(`intoss-private://<appName>`)로 토스 앱 샌드박스에서 토스 로그인·카메라/앨범·저장·계정 삭제 검증 후 심사 제출

---

## 3. iOS App Store 출시 (Capacitor)

- [ ] Apple Developer Program 가입 (연 $99)
- [ ] Firebase 콘솔 > Authentication > Sign-in method에서 **Apple** 활성화
- [ ] CocoaPods 설치 (`brew install cocoapods`)
- [ ] Capacitor 패키지 설치 및 iOS 프로젝트 생성:
  ```bash
  npm -w @kkinilog/mobile install @capacitor/core @capacitor/cli @capacitor/ios @capacitor-firebase/authentication @capacitor/local-notifications
  VITE_NATIVE=1 npm run build
  cd apps/mobile && npx cap add ios && npx cap sync ios && npx cap open ios
  ```
- [ ] Xcode 설정:
  - Signing & Capabilities에서 팀 선택 + **Sign in with Apple** 추가
  - `Info.plist`에 카메라·사진 라이브러리 권한 문구 추가 (`NSCameraUsageDescription`, `NSPhotoLibraryUsageDescription`)
  - 1024×1024 앱 아이콘(알파/투명 배경 없음) 및 스플래시 등록
  - 태블릿 미지원 시 `TARGETED_DEVICE_FAMILY = 1` (iPhone 전용) 설정
- [ ] Archive → TestFlight 실기기 검증 (Google 로그인, Apple 로그인, 카메라, 계정 삭제) → App Store Connect 제출
  - 개인정보처리방침 URL: `https://<도메인>/kkinilog/privacy.html`
  - 계정 삭제 안내 URL: `https://<도메인>/kkinilog/account-deletion.html`

---

## 4. 자주 겪는 문제 / 확인 포인트

- **기존 Google 계정 기록을 앱인토스 계정으로 옮기기**: 앱인토스 정책상 Google 로그인을 넣을 수 없으므로, 웹앱(`설정 > 데이터 백업 > 기록 내보내기`)에서 JSON을 내려받은 뒤 앱인토스 미니앱(`설정 > 데이터 백업 > 기록 가져오기`)에서 병합하면 됩니다. *(사진 파일은 JSON 백업에 포함되지 않습니다.)*
- **Cloud Functions 배포 실패 (요금제/결제)**: Firebase Functions v2와 Secret Manager는 **Blaze(종량제)** 요금제가 필요합니다. 소규모 사용량은 무료 할당량 안에 들어가지만 안전용으로 GCP 월 예산 알림을 설정하세요.
- **`apps/toss/.env` 누락 시**: 토스 로그인 시 `토스 로그인 서버 주소(VITE_TOSS_AUTH_ENDPOINT)가 아직 설정되지 않았어요` 안내가 뜹니다. `apps/toss/.env.example`을 `apps/toss/.env`로 복사해 배포된 `tossAuth` URL을 입력하세요.
- **`appName` 불일치**: 앱인토스 콘솔에 등록한 소문자 영문 ID와 `VITE_TOSS_APP_NAME`(미설정 시 기본값 `kkinilog`)이 다르면 업로드/샌드박스 실행이 거부됩니다.
- **v2 규칙 미배포 상태에서 웹앱 접속 시**: 기존 v1 단일 문서로 자동 폴백되므로 데이터 유실 없이 계속 동작하며, `firestore.rules`를 게시한 뒤 다시 로그인하면 월별 구조(v2)로 자동 마이그레이션됩니다.
- **빌드·로컬 테스트 시 `npm` 명령어 요약**: `npm test` (전체 테스트), `npm run dev` (웹/iOS UI), `npm run dev:toss` (앱인토스 UI, 포트 5174), `npm run build:all` (두 앱 동시 빌드).

