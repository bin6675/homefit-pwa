# 홈핏 15분 (Silent HomeFit PWA)

모바일 홈 화면에 PWA로 설치해 매일 사용하는 **15분 무소음 전신 홈트레이닝 인터벌 타이머 + 월간 운동/음주 캘린더 + Gemini AI 식단·음주 트래커** 웹 앱입니다.

## 주요 기능
- **⏱️ 15분 무소음 전신 인터벌 타이머 (총 900초)**
  - 기본 모드(`40초 운동 / 20초 휴식`) · 업그레이드 모드(`45초 운동 / 15초 휴식`) 선택
  - 워밍업(1분 30초) → 메인 전신 서킷 4동작 × 3세트(12분) → 쿨다운(1분 30초)
  - 구간별 컬러 테마(워밍업 앰버 / 운동 코랄 레드 / 휴식 시안 블루 / 쿨다운 퍼플), 한국어 음성 안내(Web Speech API), 종료 3·2·1초 비프음 및 전환음(Web Audio API), 화면 꺼짐 방지(Screen Wake Lock API), 완주 시 자동 기록
- **📅 월간 캘린더 & 통계**
  - 날짜별 운동 완료(✅), 음주 여부(🍺), 총 섭취 칼로리 한눈에 표시
  - 월간 운동 일수, 연속 운동 스트릭, 음주 일수, 일평균 섭취 칼로리 집계 및 날짜별 수동 토글
- **🍽️ 식단 칼로리 & 음주 트래커**
  - 아침/점심/저녁/간식 탭별 기록, 음식 + 주류 칼로리 분리 프로그레스 바
  - **Gemini API (`gemini-3.5-flash-lite`)** 자연어 칼로리 자동 계산 + 오프라인 수동 입력 지원
  - 주종별(소주, 맥주, 생맥주, 하이볼, 위스키, 와인, 막걸리) 잔/병 카운터 및 칼로리 자동 합산
- **☁️ 로컬 우선 + Firebase 실시간 동기화 & JSON 백업**
  - 로그인 없이도 즉시 `localStorage` 모드로 사용 가능
  - Google 로그인 시 Firestore(`users/{uid}/dailyLogs/{YYYY-MM-DD}`, `users/{uid}/settings/profile`) 오프라인 영속성 + 실시간 동기화
  - 전체 기록 JSON 내보내기 / 불러오기 지원

---

## 로컬 개발 실행

```bash
npm install
cp .env.example .env.local   # Firebase 연동 시 값 입력 (미입력 시 로컬 모드로 바로 실행 가능)
npm run dev
```

프로덕션 빌드 검증:
```bash
npm run build
npm run preview
```

---

## 직접 설정해야 할 배포 체크리스트 (Firebase → GitHub Secrets → GitHub Pages)

### 1단계: Firebase 프로젝트 생성 및 설정 (무료 Spark 요금제)
1. [Firebase Console](https://console.firebase.google.com/) 접속 → **프로젝트 추가** 클릭 후 프로젝트 생성 (Google Analytics는 선택 사항).
2. **Authentication 설정:**
   - 좌측 메뉴 **빌드 → Authentication → 시작하기**
   - **Sign-in method** 탭에서 **Google** 선택 → **사용 설정** 켜기 → 프로젝트 지원 이메일 선택 후 저장.
   - **Settings → 승인된 도메인(Authorized domains)** 에 배포할 GitHub Pages 도메인 추가:
     - 예: `<내_깃허브_아이디>.github.io`
3. **Cloud Firestore 생성 및 보안 규칙 적용:**
   - 좌측 메뉴 **빌드 → Firestore Database → 데이터베이스 만들기**
   - 위치 선택(예: `asia-northeast3 (서울)`) → **프로덕션 모드에서 시작** 선택.
   - 생성 후 **규칙(Rules)** 탭을 열고, 이 프로젝트 루트의 [`firestore.rules`](./firestore.rules) 내용을 그대로 복사·붙여넣기한 뒤 **게시(Publish)** 클릭.
4. **웹 앱 등록 및 설정값 복사:**
   - 프로젝트 개요 좌측 상단 **⚙️ 프로젝트 설정 → 일반 → 내 앱 → 웹(`</>`) 아이콘** 클릭.
   - 앱 닉네임 입력 후 등록 → 화면에 표시되는 `firebaseConfig` 의 6개 값을 복사:
     - `apiKey`
     - `authDomain`
     - `projectId`
     - `storageBucket`
     - `messagingSenderId`
     - `appId`

### 2단계: `.env.local` (로컬용) 및 GitHub Secrets (배포용) 등록
- **로컬 테스트용:** `.env.example`을 `.env.local`로 복사하고 위 6개 값을 입력합니다.
- **GitHub Pages 자동 배포용:**
  1. 코드를 GitHub 저장소(`main` 브랜치)에 푸시합니다.
  2. GitHub 저장소 페이지 → **Settings → Secrets and variables → Actions → New repository secret** 클릭.
  3. 아래 6개 Secret을 각각 등록합니다:
     - `VITE_FIREBASE_API_KEY`
     - `VITE_FIREBASE_AUTH_DOMAIN`
     - `VITE_FIREBASE_PROJECT_ID`
     - `VITE_FIREBASE_STORAGE_BUCKET`
     - `VITE_FIREBASE_MESSAGING_SENDER_ID`
     - `VITE_FIREBASE_APP_ID`

> **보안 안내:** Gemini API 키는 공개 저장소 노출을 막기 위해 `.env`나 GitHub Secrets에 넣지 않습니다. 앱 접속 후 우측 상단 **⚙️ 설정** 모달에서 직접 입력하면 본인 기기 브라우저의 `localStorage`에만 안전하게 저장됩니다.

### 3단계: GitHub Pages 활성화
1. GitHub 저장소 페이지 → **Settings → Pages** 이동.
2. **Build and deployment → Source** 드롭다운에서 **`GitHub Actions`** 선택.
3. `main` 브랜치에 커밋을 푸시하거나 **Actions → Deploy to GitHub Pages → Run workflow** 를 실행하면 자동으로 빌드 및 배포됩니다.
   - `.github/workflows/deploy.yml`이 저장소 이름에 맞춰 Vite `base` 경로(`/<repo-name>/` 또는 `*.github.io`의 경우 `/`)를 자동 설정합니다.

### 4단계: 모바일 홈 화면에 PWA로 설치 & AI 키 등록
1. 배포된 URL(`https://<아이디>.github.io/<저장소명>/`)을 스마트폰 브라우저에서 엽니다.
   - **iOS (Safari):** 하단 **공유 버튼 → 홈 화면에 추가**
   - **Android (Chrome):** 우측 상단 메뉴 **`⋮` → 앱 설치 / 홈 화면에 추가**
2. 홈 화면 아이콘으로 실행하면 주소창 없는 전체화면(`standalone`) 앱으로 동작합니다.
3. 우측 상단 **⚙️ 설정**에서:
   - **Google 계정으로 로그인** (클라우드 동기화 활성화)
   - [Google AI Studio](https://aistudio.google.com/apikey)에서 발급받은 **Gemini API 키** 입력 후 저장
