# 가족여행 — 시드니

가족 전용 프라이빗 여행 앱. 엄선한 일정·장소·예약 정보만 가족끼리 공유하고, 장소별로 코멘트를 남긴다.
모바일 우선 웹앱 (390px 기준, 데스크톱은 최대폭 480px 중앙 정렬).

**정본 스펙 문서: [`docs/SPEC.md`](docs/SPEC.md)** — 대화 SPEC 변경은 이 파일에 반영된다.

## 스택
- **Next.js** (App Router, TypeScript) — create-next-app@latest 스캐폴딩 (실제 버전 16.x, SPEC "14+" 충족)
- **Tailwind CSS v4** — 모바일 우선, 하단 탭 네비게이션
- **Supabase** — Auth · Postgres · Storage
- **Google Maps** — Maps JavaScript API, Places API, Routes API
- **Google Cloud** (Phase 7) — Translation API v2, Vision API TEXT_DETECTION
- **React Query** — 서버 상태 관리
- **Vercel** — 배포

> Next 16 은 Next 14 와 규칙/API 가 일부 다릅니다 (예: `cookies()`, `headers()`, `params` 가 async). 코드 작성 전 `node_modules/next/dist/docs/` 참조하세요.

## 폴더 구조
```
.
├── src/
│   ├── app/
│   │   ├── (auth)/            # 로그인·가입 (하단 탭 없음)
│   │   ├── (app)/             # 인증 필요 (하단 탭 있음)
│   │   ├── api/signup/        # 서버 전용 초대 코드 가입
│   │   └── layout.tsx
│   ├── components/            # UI 컴포넌트 (BottomTabs, Providers)
│   ├── lib/
│   │   ├── env.ts             # 환경 변수 검증 (필수는 부팅 시, Google 키는 사용 시)
│   │   ├── palette.ts         # 개인색 팔레트 (고정 6색)
│   │   ├── rate-limit.ts      # IP 기반 in-memory rate limit
│   │   └── supabase/          # browser · server · admin · middleware
│   ├── instrumentation.ts     # 서버 부팅 시 env 검증 훅
│   └── proxy.ts               # (Next 16) 세션 갱신 + 라우트 가드 + 프로필 게이트
├── supabase/migrations/       # Postgres 스키마 + RLS
├── docs/SPEC.md               # 정본 스펙 (Phase 7 포함)
├── public/                    # 정적 자산
├── .env.example               # 환경 변수 템플릿
└── README.md
```

---

## 초기 설정 — 사용자가 직접 해야 하는 일

### 1) `.env.local` 준비
```bash
cp .env.example .env.local
```
`.env.local` 을 열어 실제 키 값을 채운다. **절대 커밋 금지.**

### 2) Supabase 프로젝트
1. https://supabase.com 에서 새 프로젝트 생성 (region 은 Sydney 근처 권장)
2. 대시보드 → **Project Settings → API** 에서 값 복사
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` public → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` → `SUPABASE_SERVICE_ROLE_KEY` **(서버 전용)**
3. **SQL Editor** 를 열고 `supabase/migrations/` 의 파일을 **번호 순서대로 하나씩** Run
   (`0001` → `0002` → … → `0012`). 모두 여러 번 실행해도 안전하다.
   ⚠️ `0003` 은 `booking_type` enum 에 `'flight'` 를 추가한다. Postgres 는 새 enum 값을
   추가한 트랜잭션 안에서 그 값을 쓸 수 없으므로, `0003` 을 Run 해 커밋한 **뒤에**
   `0004`(시드) 를 Run 해야 한다. 한 번에 붙여넣지 말 것.
4. **Storage** 탭에서 `avatars`, `covers`, `vouchers` 버킷 생성 확인
5. ⚠️ **Authentication → Providers → Email → "Enable email signups"** 는 **ON 으로 둔다.**
   Supabase 는 이 옵션을 OFF 로 두면 `signInWithPassword` 까지 422 로 함께 거부한다
   (즉 로그인도 막힌다). 따라서 대시보드 레벨 차단은 사용하지 않고, 다음 **두 겹의**
   대체 방어로 가족 외 계정을 차단한다:
   - **`profiles` RLS**: INSERT 정책이 없어 anon/authenticated 클라이언트가
     profiles 행을 만들 수 없다. `service_role` 을 쓰는 `/api/signup` 만 삽입 가능
     (service_role 은 RLS 우회).
   - **`src/proxy.ts` 프로필 게이트**: 인증됐지만 profiles 행이 없는 사용자는
     자동 로그아웃 후 `/login?reason=no_profile` 로 리다이렉트.

   결과적으로 누군가 `supabase.auth.signUp()` 을 직접 호출해 auth.users 만 만들어도
   profiles 가 없어 앱을 사용할 수 없다.

### 3) Google Cloud (Maps Platform)
1. https://console.cloud.google.com 에서 프로젝트 생성 + 결제 계정 연결 **(필수)**
2. **API 및 서비스 → 라이브러리** 에서 활성화:
   - Maps JavaScript API
   - Places API (New)
   - Routes API
   - Maps Static API *(사진 없는 장소의 대표 이미지 — 없으면 아이콘으로 대체된다)*
   - Cloud Translation API *(Phase 7)*
   - Cloud Vision API *(Phase 7)*
3. **사용자 인증 정보 → API 키 만들기** — 여러 개를 만든다:
   - **브라우저용** (Maps JS / Places): HTTP referrer 제한
     - `http://localhost:3000/*`
     - `https://<vercel-도메인>/*`
     - "API 제한사항" 에서 Maps JavaScript API, Places API, Maps Static API 허용
     - → `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`
     - ⚠️ 이 키는 사진 프록시(`/api/places/photo`)와 정적 지도 프록시에서 **서버 쪽으로도**
       쓴다. 서버 fetch 에는 Referer 가 없어 그냥 두면 referrer 제한에 걸려 전부
       403 (`Requests from referer <empty> are blocked`) 이 된다. 그래서 프록시가 요청을
       띄운 페이지 주소를 Referer 로 실어 보낸다 — **배포 도메인이 위 허용 목록에 없으면
       사진이 한 장도 안 뜬다.**
   - **Routes 서버용**: API 제한사항 → Routes API 만 → `GOOGLE_ROUTES_API_KEY`
   - **Translate 서버용** *(Phase 7)*: API 제한사항 → Cloud Translation API 만 → `GOOGLE_TRANSLATE_API_KEY`
   - **Vision 서버용** *(Phase 7)*: API 제한사항 → Cloud Vision API 만 → `GOOGLE_VISION_API_KEY`

### 4) 초대 코드
`INVITE_CODE` 를 가족끼리만 아는 문자열로 정한다. 가입 페이지에서 이 값이 서버 라우트에서 상수 시간 비교되며, 일치할 때만 계정이 생성된다.

> **Rate limit 주의**: `/api/signup` 은 IP 기준 in-memory Map 으로 무차별 대입을 완화합니다.
> **Vercel 서버리스 환경에서는 인스턴스별로 메모리가 분리되어 완전 차단은 불가능합니다.**
> 실제 위협 수준이 높아지면 Upstash/Vercel KV 같은 공유 저장소 기반 rate limit 로 교체하세요.

### 5) 첫 여행(trip) 시드
현재 스키마는 여러 trip 을 지원하지만 MVP 는 시드니 1건. 대시보드 → Table Editor → `trips` 에 한 줄 넣는다:
```sql
insert into public.trips (title, start_date, end_date, created_by)
values ('시드니 가족여행', '2026-xx-xx', '2026-xx-xx', '<나의 profile id>');
```
Phase 5 홈 탭 조립 단계에서 이 trip 이 존재한다고 가정한다.

---

## 환경변수 복구

**`.env.local` 은 `.gitignore` 에 등록되어 있어 git 에 포함되지 않습니다.
실수로 삭제하면 저장소나 GitHub 로 복구할 수 없습니다. 각 값을 다시 발급/복사해야 합니다.**

앱 시작 시 `src/lib/env.ts` 가 필수 변수 존재를 검사하고, 누락된 것이 있으면 어떤 변수가 없는지 한 번에 나열하며 부팅을 중단합니다:

```
[env] 다음 환경 변수가 비어 있습니다 (서버):
  - NEXT_PUBLIC_SUPABASE_URL
  - INVITE_CODE

해결: 프로젝트 루트에 .env.local 을 만들고 값을 채우세요.
자세한 절차는 README 의 "환경변수 복구" 섹션 참고.
```

### 각 값을 다시 얻는 방법
| 변수 | 위치 | 필요 시점 |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 대시보드 → Project Settings → API → **Project URL** | 앱 시작 시 필수 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase 대시보드 → Project Settings → API → **Project API keys → `anon` `public`** | 앱 시작 시 필수 |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase 대시보드 → Project Settings → API → **Project API keys → `service_role`** (Reveal 클릭) | 앱 시작 시 필수 |
| `INVITE_CODE` | 가족이 정한 문자열 (분실 시 새 값 정하고 재공유) | 앱 시작 시 필수 |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Google Cloud Console → APIs & Services → **Credentials** (브라우저용 키) | Phase 3~4 사용 시 |
| `GOOGLE_ROUTES_API_KEY` | Google Cloud Console → APIs & Services → **Credentials** (서버용 키) | Phase 4 사용 시 |
| `GOOGLE_TRANSLATE_API_KEY` | Google Cloud Console → Credentials + Translation API 활성화 | Phase 7 사용 시 |
| `GOOGLE_VISION_API_KEY` | Google Cloud Console → Credentials + Vision API 활성화 | Phase 7 사용 시 |
| `ANTHROPIC_API_KEY` | [Anthropic Console](https://console.anthropic.com/) → API Keys | 사진 요약 사용 시 |

Google 키 4개와 `ANTHROPIC_API_KEY` 는 없어도 앱은 뜹니다. 해당 기능(Places/Routes/Translate/
Vision) 을 실행하는 순간 `[env] '<KEY_NAME>' 가 설정되지 않았습니다.` 에러가 발생합니다.
사진 요약만은 키가 없으면 에러 대신 요약 카드가 그냥 나오지 않습니다 (줄별 번역은 그대로 동작).

### 파일을 만드는 명령
```bash
cd "$(git rev-parse --show-toplevel)"   # 프로젝트 루트로 이동
cp .env.example .env.local              # 없을 때만 (기존 파일을 덮어쓰지 않도록)
nano .env.local                         # 편집 (저장: Ctrl+O, Enter / 종료: Ctrl+X)
```

> **`TextEdit` 사용 비권장** — 기본 저장 포맷이 `.rtf` 또는 확장자가 붙은 `.env.local.txt`
> 로 저장되기 쉬워 Next.js 가 파일을 인식하지 못합니다. `nano`, `vim`, VS Code (터미널에서
> `code .env.local`), 혹은 다른 코드 에디터를 사용하세요.

파일이 잘 만들어졌는지 빠른 확인:
```bash
ls -la .env.local              # 정확히 ".env.local" 이어야 함 (.txt 안 붙게)
grep -c '^INVITE_CODE=' .env.local   # 1 이어야 함
```

---

## 로컬 실행
```bash
npm install
npm run dev
```
브라우저에서 http://localhost:3000

기본 진입 시 세션이 없으면 `/login` 으로, 있으면 `/home` 으로 리다이렉트됩니다.

## 배포 — Vercel

> 값(키·초대코드)은 **사용자가 직접** 입력한다. 저장소에는 어떤 실제 키도 들어가지 않는다.

### 1) GitHub 저장소 생성 및 push
저장소는 **Private** 으로 만든다 (가족 여행 정보 · 예약번호가 들어간다).
```bash
gh repo create family-trip --private --source=. --remote=origin
git push -u origin main
```
`gh` 가 없으면 GitHub 웹에서 빈 private 저장소를 만든 뒤:
```bash
git remote add origin https://github.com/<계정>/<저장소>.git
git push -u origin main
```
push 전에 `git status` 로 `.env.local` 이 목록에 없는지 확인한다 (`.gitignore` 에 있어 정상이라면 안 보인다).

### 2) Vercel 프로젝트 연결
1. https://vercel.com → **Add New… → Project** → 방금 만든 저장소 Import
2. Framework Preset 은 **Next.js** 로 자동 인식된다. Build Command · Output Directory 는 기본값 그대로 둔다.
3. Root Directory 는 저장소 루트(`./`).

### 3) 환경변수 6개 등록
Vercel → **Settings → Environment Variables** 에 아래 6개를 등록한다.
Production · Preview · Development 세 환경에 모두 체크한다 (Preview 빌드도 env 검증을 통과해야 한다).

| 변수 | 노출 | 값 출처 |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | 클라이언트 | Supabase → Project Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 클라이언트 | 같은 화면 → `anon` `public` |
| `SUPABASE_SERVICE_ROLE_KEY` | **서버 전용** | 같은 화면 → `service_role` (Reveal) |
| `INVITE_CODE` | **서버 전용** | 가족끼리 정한 문자열 |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | 클라이언트 | Google Cloud → Credentials (브라우저용 키) |
| `GOOGLE_ROUTES_API_KEY` | **서버 전용** | Google Cloud → Credentials (Routes 전용 키) |

`NEXT_PUBLIC_*` 은 번들에 그대로 박히므로 브라우저에서 보인다 — 정상이다. 대신 그 키에는
**HTTP referrer 제한**이 걸려 있어야 한다 (아래 5번). 나머지 3개는 절대 `NEXT_PUBLIC_` 접두어를 붙이지 않는다.

*(Phase 7 번역 기능을 켤 때 `GOOGLE_TRANSLATE_API_KEY`, `GOOGLE_VISION_API_KEY` 2개를 추가한다.)*

### 4) 데이터베이스 마이그레이션 적용
Vercel 은 DB 를 건드리지 않는다. Supabase SQL Editor 에서 `supabase/migrations/` 를 **번호 순서대로** Run 한다
(이미 초기 설정에서 적용했다면 아직 안 돌린 번호만). 전부 여러 번 실행해도 안전하다.

### 5) 배포 후 마무리
1. **Supabase → Authentication → URL Configuration**
   - Site URL 을 `https://<vercel-도메인>` 로 변경
   - Redirect URLs 에 `https://<vercel-도메인>/**` 추가 (`http://localhost:3000/**` 는 남겨 둔다)
2. **Google Cloud → Credentials → 브라우저용 키 → 애플리케이션 제한사항**
   - referrer 허용 목록에 `https://<vercel-도메인>/*` 추가
   - 이걸 빼먹으면 지도·장소 검색이 조용히 실패하고(`RefererNotAllowedMapError`),
     **사진도 한 장도 뜨지 않는다** — 프록시가 이 도메인을 Referer 로 보내기 때문이다.
3. 스모크 테스트 — 실제 배포 도메인에서 한 번씩 눌러 본다:
   초대 코드로 가입 → 로그인 → 저장 탭에서 장소 검색·저장 → 일정 배치 →
   지도 탭 경로선 → 장소 상세 진입(사진·영업시간) → 코멘트 작성·삭제
4. 잘못된 키를 넣었으면 값 수정 후 **Redeploy** 해야 반영된다 (`NEXT_PUBLIC_*` 은 빌드 타임에 박힌다).

---

## 진행 상황
- [x] **Phase 1** — 스캐폴딩 · Supabase 스키마 · RLS · `.env.example` · README
- [x] **Phase 2** — 서버 라우트 초대 코드 가입 · 로그인 · 프로필(닉네임/사진/색상) · 하단 탭 레이아웃
- [x] **Phase 3** — 저장 탭(Places 검색·저장), 일정 배치 바텀시트, 타임라인
- [x] **Phase 4** — 자동 동선(Routes + 렌트카 기간 기반 수단 + 캐싱), 지도 탭
- [x] **Phase 5** — 예약함(CRUD·링크·PDF), 홈 탭 조립
      (홈 조립은 Phase 5 당시 예약함까지만 되어 있었고, 커버·D-day·아바타 줄·다음 일정은
      `design-pass-2` 에서 마감했다)
- [x] **Phase 6** — 장소 상세(`/places/[id]`), 가족 코멘트, Vercel 배포 가이드
- [ ] Phase 7 — 번역 (텍스트 → 즐겨찾기 → 이미지). 우하단 FAB, 부모님 사용성 최우선. 자세한 스펙: [`docs/SPEC.md` §8](docs/SPEC.md#8-phase-7--번역-기능)
