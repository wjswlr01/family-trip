# 가족여행 — 시드니

가족 전용 프라이빗 여행 앱. 엄선한 일정·장소·예약 정보만 가족끼리 공유하고, 장소별로 코멘트를 남긴다.
모바일 우선 웹앱 (390px 기준, 데스크톱은 최대폭 480px 중앙 정렬).

## 스택
- **Next.js** (App Router, TypeScript) — create-next-app@latest 로 스캐폴딩 (실제 설치 버전은 16.x, SPEC 상 "14+" 요건 충족)
- **Tailwind CSS v4** — 모바일 우선, 하단 탭 네비게이션
- **Supabase** — Auth (이메일+비밀번호, 초대 코드 검증) · Postgres · Storage
- **Google Maps** — Maps JavaScript API, Places API, Routes API
- **React Query** — 서버 상태 관리
- **Vercel** — 배포

> Next 16 은 Next 14 와 일부 API/규칙이 다릅니다. 코드 작성 전 `node_modules/next/dist/docs/` 를 참조하세요.

## 폴더 구조
```
.
├── src/app/                       # App Router 페이지·레이아웃
├── supabase/
│   └── migrations/
│       └── 0001_initial.sql       # 스키마 + RLS + Storage 버킷
├── public/                        # 정적 자산
├── .env.example                   # 필요한 환경 변수 템플릿
└── README.md
```

---

## 초기 설정 — 사용자가 직접 해야 하는 일

### 1) `.env.local` 준비
```bash
cp .env.example .env.local
```
`.env.local` 을 열어 아래 항목 값을 채운다. 절대 커밋하지 않는다.

### 2) Supabase 프로젝트
1. https://supabase.com 에서 새 프로젝트 생성 (region 은 Sydney 근처 권장)
2. 대시보드 → **Project Settings → API** 에서 값 복사
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` public → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` → `SUPABASE_SERVICE_ROLE_KEY` *(서버 전용)*
3. **SQL Editor** 를 열고 `supabase/migrations/0001_initial.sql` 전체를 붙여넣고 Run.
   - 또는 Supabase CLI: `supabase link --project-ref <ref>` 후 `supabase db push`
4. **Storage** 탭에서 `avatars`, `covers`, `vouchers` 버킷이 생성되었는지 확인
5. **Authentication → Providers → Email** 에서 "Confirm email" 옵션 정책을 팀 규칙에 맞게 설정

### 3) Google Cloud (Maps Platform)
1. https://console.cloud.google.com 에서 프로젝트 생성 + 결제 계정 연결 *(필수)*
2. **API 및 서비스 → 라이브러리** 에서 활성화:
   - Maps JavaScript API
   - Places API (New)
   - Routes API
3. **사용자 인증 정보 → API 키 만들기** — 2개를 만든다.
   - **브라우저용** (Maps JS / Places): "애플리케이션 제한사항 → HTTP 리퍼러" 로
     - `http://localhost:3000/*`
     - `https://<vercel-도메인>/*`
     - "API 제한사항" 에서 Maps JavaScript API, Places API 만 허용
     - → `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`
   - **서버용** (Routes): "API 제한사항" 에서 Routes API 만 허용
     - → `GOOGLE_ROUTES_API_KEY`

### 4) 초대 코드
`INVITE_CODE` 를 가족끼리만 아는 문자열로 정한다. 가입 페이지에서 이 값이 일치해야만 계정이 생성된다.

### 5) 첫 여행(trip) 시드
현재 스키마는 여러 trip 을 지원하지만 MVP 는 시드니 1건. 대시보드 → Table Editor → `trips` 에 다음처럼 한 줄 넣으면 된다 (`created_by` 는 최초 가입한 프로필 uuid).
```sql
insert into public.trips (title, start_date, end_date, created_by)
values ('시드니 가족여행', '2026-xx-xx', '2026-xx-xx', '<나의 profile id>');
```
Phase 5 홈 탭 조립 단계에서 이 trip 이 존재한다고 가정한다.

---

## 로컬 실행
```bash
npm install
npm run dev
```
브라우저에서 http://localhost:3000

## 배포 — Vercel
1. GitHub 저장소 생성 후 push
2. Vercel → Import Project → 이 저장소 선택
3. **Environment Variables** 에 `.env.local` 의 값을 모두 등록
   - `SUPABASE_SERVICE_ROLE_KEY`, `GOOGLE_ROUTES_API_KEY` 는 서버 전용
   - `NEXT_PUBLIC_*` 세 개는 클라이언트 노출됨(정상)
4. 배포 완료 후 Vercel 도메인을 Google Maps API 키의 referrer 허용 목록에 추가

---

## 진행 상황
- [x] **Phase 1** — 스캐폴딩 · Supabase 스키마 · RLS · `.env.example` · README
- [ ] Phase 2 — 인증(초대 코드), 프로필, 하단 탭 레이아웃
- [ ] Phase 3 — 저장 탭 (Places 검색·저장), 일정 배치 바텀시트, 타임라인
- [ ] Phase 4 — 자동 동선 (Routes 연동, 렌트카 기간 기반 수단, 캐싱), 지도 탭
- [ ] Phase 5 — 예약함(CRUD·링크·PDF), 홈 탭 조립
- [ ] Phase 6 — 코멘트, 장소 상세, 마무리 폴리시, 배포
