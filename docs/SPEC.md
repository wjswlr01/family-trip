# SPEC — 가족여행 앱 (시드니) v1.1

프로젝트의 **정본(canonical) 스펙 문서**. 대화 SPEC 변경 시 여기 반영한다.

---

## 0. 프로젝트 개요
가족 전용 프라이빗 여행 앱. 한국 '트리플' 앱과 유사한 모바일 우선 웹앱.
엄선한 일정·장소·예약 정보만 가족끼리 공유하고, 장소별 코멘트를 남긴다.
- 배포: Vercel / 저장소: 이 폴더에서 git init 후 GitHub 연동
- 대상 사용자: 가족 구성원 소수 (초대 코드 가입)

## 1. 기술 스택 (고정)
- Next.js 14+ (App Router, TypeScript) — 실제 스캐폴딩 버전은 16.x
- Tailwind CSS — 모바일 우선, 하단 탭 네비게이션
- Supabase: Auth(이메일+비밀번호, 초대 코드 검증) / Postgres / Storage
- Google Maps: Maps JavaScript API, Places API(자동완성·상세), Routes API(구간 이동시간·경로)
- Google Cloud: Translation API v2 (Phase 7), Vision API TEXT_DETECTION (Phase 7)
- 상태관리: React Query(서버 상태) + 최소한의 클라이언트 상태

## 2. 정보 구조 — 하단 탭 4개 (고정, 5번째 탭 금지)
1. **홈**: 여행 커버(+D-day) → 가족 아바타 줄 → 다음 일정 미리보기 → 예약함 → 예산 요약
   → 준비물 체크리스트 → 여행 정보(항공·숙소, 현지 정보, 비상 연락처, 메모). 준비물·여행 정보는 예전 준비 탭에서 옮겨 왔다 (`/prep` → `/home` 리다이렉트).
   홈은 보는 화면이라 설정·편집 컨트롤을 얹지 않는다 — 커버 우측 상단은 사진 변경(카메라)과
   **활동 알림(종, §3.7)** 뿐이고, 여행 단위 설정은 마이페이지 → `/trip-settings` 로 들어간다.
2. **일정**: Day 칩 전환 → 시간순 타임라인. 장소 카드 사이에 구간 이동정보(수단 아이콘·소요시간·거리) 자동 표시
3. **지도**: Day별 색상 마커 + 선택한 Day의 경로 폴리라인. Day 칩으로 필터.
   구글이 그려 주는 POI 를 누르면 구글 기본 정보창 대신 우리 화면으로 이어진다 —
   이미 저장한 곳이면 상세로, 아니면 저장 시트
4. **저장**: Places 자동완성 검색 → 저장(맛집/카페/명소/기타 태그) → "일정에 넣기"(Day+시간 선택 바텀시트).
   헤더에 **목록 / 지도 전환**이 있고 카테고리 필터는 두 모드가 공유한다(§3.3)

- **장소 상세**: 사진 → 기본 정보(평점·가격대·주소·오늘 영업시간·전화·홈페이지·"구글맵으로 이동")
  → [자세히 보기](요일별 영업시간·편의정보·구글 리뷰) → 가족 코멘트 → **일정에 추가** → 먹을 것.
  판단에 필요한 값은 접지 않고, 훑어보는 값만 접는다
  - **"일정에 추가" 는 접는 영역 밖.** 이 화면의 결론이라 접힌 채로는 못 찾는다. 가족 의견을 읽은 바로 다음에 둔다.
  - **"구글맵으로 이동" 은 장소 정보 딥링크**(`/maps/search/?api=1&query=…&query_place_id=…`) — 사진·메뉴·리뷰가 있는 그 장소 화면이 열린다.
    길찾기(`/maps/dir/?api=1&…`)는 지도 액션 시트의 [길찾기]에만 쓴다. 두 동작을 섞지 않는다.
- **마이페이지**: 닉네임, 프로필 사진 업로드, 개인 색상(자동 배정, 변경 가능), **여행 설정 진입**
- **여행 설정** (`/trip-settings`): 여행 인원(기본값) + 일자별 인원(기본값과 다른 날만).
  마이페이지가 "나" 라면 여기는 "이 여행". 환율은 예산 화면에서 바꾼다.
  진입은 **마이페이지의 "여행 설정" 줄** — 한 번 맞추면 다시 안 들어가는 값이라 홈 커버 자리를 쓰지 않는다.
- **앨범** (`/album`, 하단 탭 — 준비 탭 자리): Day 칩(사진 수 배지) → 3열 정사각 그리드(최신순) → 전체 화면 뷰어
  (스와이프·핀치 줌·올린 사람·시각·[원본 다운로드]). 본인 사진만 삭제. 우하단 [사진 올리기] 는 선택한 Day 로 원본 업로드.
  - 원본은 **소유자 1명의 구글 드라이브**(`drive.file`)에 `{여행 제목}/Day N (MM.DD)` 로 저장. 가족은 구글 로그인을 하지 않는다 —
    소유자가 `/admin/drive-connect` 에서 한 번 승인한 refresh token(`GOOGLE_DRIVE_REFRESH_TOKEN`)으로 서버가 업로드 세션을 만든다.
  - 파일은 서버를 거치지 않는다: `/api/album/upload-session` → 브라우저가 드라이브 resumable URL 로 직접 PUT → `/api/album/complete`.
  - 사진만(HEIC 포함, 축소 없음). 동영상은 클라이언트·서버 모두 거절. 그리드·뷰어는 드라이브 썸네일(`/api/album/thumb`), 원본은 다운로드에서만.
- **예산** (Phase 8): 홈의 예산 요약 카드 → `/budget`. 탭은 4개로 고정이라 새 탭을 만들지 않는다.
- **번역 FAB** (Phase 7): 모든 화면 우하단 고정 (bottom-right, 하단 탭 위 16px, 우측 16px)

## 3. 핵심 기능 명세

### 3.1 인증·프로필
- **초대 코드 검증은 반드시 서버에서만 수행한다.**
- 가입은 오직 `/api/signup` 서버 라우트에서만 처리:
  - `process.env.INVITE_CODE` 와 상수 시간 비교 → 일치 시에만
  - service role key 로 만든 admin 클라이언트로 `auth.admin.createUser()` 호출
  - profiles 행 insert
- `INVITE_CODE`, `SUPABASE_SERVICE_ROLE_KEY` 에 **`NEXT_PUBLIC_` 접두사 절대 금지**
- 클라이언트에서 `supabase.auth.signUp()` 절대 호출 금지 (로그인은 `signInWithPassword` OK)
- Rate limit: IP 기준 in-memory Map (Vercel 서버리스는 인스턴스별 메모리가 분리되어 완전 차단 불가 — 무차별 대입 완화용)
- **Supabase 대시보드의 "신규 가입 차단"(Enable email signups OFF) 은 사용하지 않는다.**
  - Supabase 는 이 옵션을 OFF 로 두면 `signInWithPassword` 까지 422 로 함께 거부한다 (로그인 불가).
  - 대신 **두 겹의 방어**로 가족 외 계정을 차단:
    1. **profiles RLS**: INSERT 정책이 없어 anon/authenticated 클라이언트가 profiles 행을 만들 수 없다. `service_role` 을 쓰는 `/api/signup` 만 삽입 가능 (service_role 은 RLS 우회).
    2. **`src/proxy.ts` 프로필 게이트**: 인증됐지만 profiles 행이 없는 사용자는 자동 로그아웃 후 `/login?reason=no_profile` 로 리다이렉트.
  - 누군가 `supabase.auth.signUp()` 을 직접 호출해 auth.users 만 만들어도 profiles 가 없어 앱을 사용할 수 없다.
- profiles: 닉네임(필수), 프로필 사진(Storage 업로드, 미설정 시 닉네임 첫 글자+개인색 아바타), 개인색
- **개인색 팔레트 (고정 6색, Claude Design 시안값)**: `#D9772B` (dad) · `#C0496F` (mom) · `#6B5BD2` (son) · `#1D9E75` (daughter) · `#B45309` (aunt) · `#2F7FBF` (spare)
  - 신규 가입 시 이미 사용 중인 색은 제외하고 남은 색에서 배정. 6명 초과 시 순환.
  - CSS 토큰(`--color-member-*`)과 런타임 상수(`src/lib/palette.ts` `PROFILE_COLORS`) 가 동일 값으로 통일됨.
- 권한: 가족 전원 동일 — 장소 저장·일정 배치·예약 등록·코멘트 모두 가능

### 3.2 예약함
- 유형: 항공 / 렌트카 / 호텔 / 에어비앤비 / 투어 (enum)
- 필드: 제목, 유형, 시작일시, 종료일시(선택), 예약번호(선택), 확인 링크 URL(선택), 바우처 파일(선택, PDF·이미지 → Supabase Storage)
- **시각 규칙**: `start_at`/`end_at` 은 timestamptz 지만 항상 UTC 오프셋(+00)에 **현지 벽시계 시각**을 담고, 앱도 UTC 로 포맷한다. 한국에서 보든 시드니에서 보든 같은 숫자가 보이며, 출발지·도착지 타임존이 다른 항공편을 각각 현지 시각으로 표시할 수 있다. (`itinerary_items."time"` 이 이미 타임존 없는 벽시계 time 인 것과 규칙이 일치)
- 카드 UI: 유형 아이콘 + 제목 + 날짜 + [예약 확인](링크 새 탭) + [바우처 보기](Storage 파일)
- 렌트카 예약의 시작~종료 기간은 §3.4 이동수단 자동 제안에 사용된다

### 3.3 저장 장소 → 일정 배치
- 저장: Places Autocomplete 결과에서 place_id, 이름, 좌표, 주소, 평점, 사진 참조 저장
- 배치: 저장 카드 → "일정에 넣기" → Day 선택 + 시간(HH:mm) → itinerary_items 생성
- 타임라인에서 시간 수정·삭제·Day 이동 가능. 변경 시 해당 Day 동선 재계산
- **장소별 메모** = `itinerary_items.note` — "그날 그 장소에서 어떻게 즐길지". `places.memo` 가 아니라 배치에 붙인다:
  같은 장소를 다른 날에 또 넣으면 그날의 계획이 달라 메모도 달라야 한다.
  - 표시: 일정 타임라인 카드·지도 리스트 카드에서 주소 아래 한 줄(2줄까지, 넘치면 말줄임). 없으면 "메모 추가" 를 옅게.
  - 입력: 장소 액션 시트의 메모 줄 → 일정 수정 시트(메모 칸에 초점). 비우고 저장하면 지워진다(빈 문자열이 아니라 NULL).
  - Day 전체의 한 줄 개요(`day_notes`)는 **"타이틀"** 로 부른다 — 장소 메모와 헷갈리지 않게 용어를 분리했다.
- **저장 탭의 지도**: 헤더에 `[목록] [지도]` 분절 토글. 지도를 목록 위에 **고정하지 않는** 이유 —
  저장 탭은 훑어 내리는 화면이라 상단에 지도를 붙이면 목록이 늘 밀리고, 좁은 띠에서는 수십 개 핀이 겹쳐
  오히려 위치를 못 읽는다. 지도 모드에서만 화면을 꽉 채운다.
  - 카테고리 필터 칩은 두 모드가 공유한다. 지도는 필터된 목록에 `fitBounds` 하므로 화면 밖 마커가 없어 뷰포트 컬링이 필요 없다.
  - 마커는 지도 탭의 **저장 레이어 핀**(`savedPinUrl`, 카테고리 색 물방울)을 그대로 쓴다.
  - 마커 탭 → 목록으로 돌아가 그 카드로 스크롤 + accent 테두리. 별도 액션 시트를 만들지 않는다 —
    카드에 이미 [일정에 넣기] [삭제] 와 상세 진입이 다 있다.

### 3.4 자동 동선 (핵심)
- 같은 Day 안에서 시간순으로 정렬된 인접 장소 쌍마다 Routes API 로 이동시간·거리·polyline 계산
- 이동수단 결정 로직:
  1) 해당 구간의 출발 시각이 렌트카 예약 기간 안이면 기본값 'DRIVE(렌트카)'
  2) 기간 밖이면 기본값 'TRANSIT(대중교통)'
  3) 사용자가 구간별로 수동 변경 가능: 렌트카/대중교통/도보 토글 → override 저장, 자동값보다 우선
- route_segments 테이블에 캐싱(출발지·도착지·수단·계산시각). 장소/시간/수단 변경 시에만 재계산 — API 호출 최소화
- 타임라인 카드 사이 표시: 수단 아이콘 + "차량 12분 · 5.4km" 형식
- 지도 탭: 선택 Day 의 polyline 을 이어 표시, 수단별 선 스타일 구분(차량 실선/대중교통 점선/도보 짧은점선)

### 3.4.1 지도 탭 레이아웃
- **지도 + 시트** 두 층. 위는 여행 제목·기간 헤더와 Day 칩, 아래 스테이지에 지도를 깔고 그 위로 그 날의 장소 리스트 시트가 올라온다.
- 시트는 헤더(그랩바·"Day 2 · 12.24 목"·편집)를 잡고 위아래로 끌 수 있다. 3단 스냅 — 리스트 위주 / 기본(지도 35%) / 지도 위주. `fitBounds` 여백을 스냅에 맞춰 다시 계산해 마커가 시트에 가리지 않게 한다.
- Day 전환: 상단 Day 칩 또는 리스트 가로 스와이프.
- 장소 카드는 `[순번 배지] 이름 · 시간 / 카테고리 · 주소 / 메모`. 카드 사이에 구간 정보 `"648m · 도보 8분"` 을 둔다.
  - 카테고리 라벨(맛집·카페·명소·기타)은 **위 필터 칩과 같은 카테고리 색 + 볼드**. 주소와 같은 회색이면 눈에 걸리지 않는다.
- **경로선 위 라벨 칩은 두지 않는다.** 겹침이 심해 읽히지 않았다 — 구간 정보는 리스트에서만 읽고, 지도에는 마커와 경로선만 남긴다. 같은 이유로 선 스타일 범례도 없앴다(수단을 리스트에 글자로 쓴다).
- 마커·경로선 색은 Day 별로 구분한다(`--color-day-0..5`, 6색 순환).
- 카드·마커를 탭하면 액션 시트 — 사진 썸네일·평점 + [상세 보기] [길찾기]. 길찾기는 구글맵 딥링크를 새 창으로 열고 그 장소에 이어진 구간의 수단을 `travelmode` 로 넘긴다.
- 편집 모드에서는 카드 탭이 일정 수정 시트를 연다. 리스트 아래 [장소 추가](저장함에서 고름) [타이틀 추가/수정](`day_notes`).

**레이어 필터 (저장 장소 보기)**
- 지도 위에 겹쳐 칩 줄 `[일정] [맛집] [카페] [명소] [기타]`. 서로 독립이라 다중 토글이다.
  - `일정` = 이 Day 의 번호 마커 + 경로선. **기본 켜짐.** 끄면 지도가 비고 `fitBounds` 도 하지 않는다.
  - 카테고리 4개 = **아직 어느 Day 에도 배치하지 않은** 저장 장소. 기본은 모두 꺼짐.
- 이유: 저장만 해 둔 곳이 지도에 안 보이면 어디쯤인지 모른 채 일정을 짜게 된다.
- 마커를 구분한다 — 일정은 번호가 든 **채워진 원**(Day 색), 저장은 번호 없는 **속 빈 물방울 핀**(카테고리 색 테두리 + 카테고리 글리프, `--color-cat-*`). 저장 핀은 `zIndex` 를 낮춰 겹칠 때 일정이 먼저 잡히게 한다.
- 저장 마커 탭 → 같은 액션 시트에 [상세 보기] [길찾기] **[Day N 에 추가]**. 추가하면 시간 선택 시트가 그 Day·다음 시각으로 열리고, 넣는 순간 저장 레이어에서 빠져 번호 마커가 되며 경로가 다시 계산된다.
- 성능: 지도가 멈출 때(`idle`)의 뷰포트 안에 있는 저장 장소만 마커를 만든다. **클러스터링은 하지 않는다** — 가족 여행 규모(수십 개)에서는 개별 핀이 뭉쳐 사라지는 손해가 더 크고, 뷰포트 컬링만으로 마커 수가 충분히 억제된다.

### 3.5 코멘트
- 장소(저장 장소 단위)에 코멘트 작성·삭제(본인 것만)
- 표시: 프로필 아바타 + 닉네임 + 상대시간 + 내용, 채팅 버블 스타일
- 일정 타임라인 카드에 해당 장소 코멘트 참여자 아바타를 겹침 표시(최대 3+n)

### 3.6 계획 예산 (Phase 8)
- 두 갈래를 한 화면에서 합산한다: **예약함 금액**(bookings.amount) + **직접 적은 예상 비용**(budget_items).
- 예약 유형은 예산 분류에 대응한다: 항공→항공, 호텔·에어비앤비→숙소, 투어→투어, 렌트카→교통.
- **환율 API 를 붙이지 않는다.** `trips.krw_per_aud` 를 가족이 앱에서 직접 고치고, 모든 금액에 원화 환산을 함께 보여 준다. 계획 단계의 어림 계산이라 실시간 정확도보다 "우리가 합의한 환율" 이 맞다.
- 통화가 AUD·KRW 로 섞이므로 **합계는 AUD 로 모으고** 표시할 때 환율을 곱한다.
- **표시 기본 통화는 원화.** 가족이 체감하는 단위가 원화라 원화를 앞세우고 AUD 를 괄호로 붙인다 — `1,111,000원 (A$1,234)`. 총액·1인당·소계 모두 같다. 입력은 AUD·KRW 둘 다 받는다.
- 금액이 비어 있는 예약은 **"미정"** 으로 표시하고 합계에서 제외하되, 몇 건이 빠졌는지 항상 알린다 (합계를 과소평가한 채로 믿지 않게).
- **카테고리별 / 일자별** 두 갈래로 본다. 일자별은 Day 0~N 목록 + 각 날의 합계·항목 수, 펼치면 그 날 항목과 1인당 금액.
  - 예약의 Day 는 `start_at` 의 현지 벽시계 날짜를 `trips.start_date` 와 견줘 구한다. 숙소처럼 여러 날에 걸친 예약은 **시작일에 붙이고 "4박" 을 함께 보여 준다** (날짜마다 쪼개면 합계가 이중으로 잡힌다).
  - 항공권은 출발·귀국 편 모두 여행 전체를 위한 비용이라 특정 일차에 넣지 않는다. 여행 기간 밖의 예약, `day_no` 가 없는 항목과 함께 **"기간 전체"** 로 묶는다.
- **1인당은 그 날 인원으로 나눈다.** 여행 중간에 인원이 바뀌므로(예: Day 3 에 합류해 5→6명) `trip_day_members` 의 그 날 인원을 쓰고, 없으면 `trips.member_count`. 전체 1인당은 각 날의 1인당을 더한 값이다.
  - "기간 전체" 묶음은 **여행 중 최대 인원** 으로 나누고 그 기준을 화면에 밝힌다 — 인원수만큼 산 비용이라 적은 인원으로 나누면 1인당이 부풀려진다.

### 3.7 활동 알림 (Phase 9)
- 홈 커버 우측 상단 **종 아이콘** → 바텀시트에 최근 활동 30건. 무한 스크롤은 없다.
- 한 줄 = 작성자 아바타 + `"성준님이 Bar Totti's 에 코멘트를 남겼어요 · 2시간 전"`. 탭하면 그 대상으로 이동.
- 모으는 활동: 코멘트 작성 / 장소 저장 / 일정 배치 / 먹을것 추가 / 예약 등록 / 사진 업로드.
  사진은 같은 사람이 같은 Day 에 잇달아(30분 안) 올린 것을 한 줄로 묶는다 — `"엄마님이 Day 2에 사진 12장을 올렸어요"`, 탭하면 `/album?day=2`.
- **별도 activity 테이블을 만들지 않고 기존 테이블의 `created_at` 을 합친다.** 이유:
  1) 기존 행에 이미 `created_by`·`created_at` 이 있어 **과거 활동까지 그대로** 보인다. 새 테이블은 도입 이전이 비어 있다.
  2) 활동을 쓰는 자리마다 두 번 insert 하면 한쪽만 실패했을 때 조용히 어긋난다. 원본이 유일한 사실이면 어긋날 자리가 없다.
  3) 가족 6명 규모라 5개 테이블을 각 30건씩 받아 합치고 30건으로 자르는 비용이 무의미하게 작다.
  이 규모를 넘어서면 트리거로 채우는 activity 테이블로 바꾼다 — 훅 하나(`use-activity`)만 갈아끼우면 된다.
- `comments`·`place_wishlist` 에는 `trip_id` 가 없어 `places!inner` 로 조인해 여행 단위로 좁힌다.
- **마지막 확인 시각은 기기의 `localStorage`** (`activity-seen:{tripId}`). 읽음 상태는 사람마다·기기마다 달라도 무해해
  컬럼을 늘리고 마이그레이션할 값이 아니다. 그 시각 이후 **남이 한** 활동이 있으면 종에 빨간 점(내 활동으로는 켜지 않는다).
- 시트를 열 때 읽음 처리하되 강조 기준은 **열기 직전 값**으로 붙잡아 둔다 — 열자마자 강조가 사라지면 무엇이 새것인지 알 수 없다.

## 4. DB 스키마 (Supabase / Postgres, RLS 필수)
- **profiles**: id(uuid, auth.users FK), nickname, avatar_url, color, created_at
- **trips**: id, title, cover_url, start_date, end_date, member_count(int, default 6), krw_per_aud(numeric, default 900), created_by
  - `krw_per_aud` = 예산 화면의 원화 환산 기준. 환율 API 대신 사용자가 앱에서 직접 고친다(§3.6).
  - `member_count` = 실제 여행 인원의 **기본값**. 앱 가입자 수(profiles 행 수)와 다를 수 있어 별도로 둔다(앱 미사용 가족·유아 동반 등). 일자별 예외는 `trip_day_members`.
- **trip_day_members**: trip_id, day_no, member_count, updated_at — 기본 인원과 다른 날만 행이 있다. primary key(trip_id, day_no)
  - jsonb 맵을 `trips` 에 두지 않은 이유: 맵은 한 칸을 고치려면 전체를 읽어 다시 써야 해 두 사람이 서로 다른 날을 동시에 고치면 앞의 수정이 지워진다(설정은 가족 전원이 고칠 수 있다). 행 단위 upsert 는 그런 문제가 없고 `day_no >= 0`·`member_count > 0` 을 DB 제약으로 지킬 수 있다. 행 수는 여행 일수만큼이라 조회 비용도 문제되지 않는다.
  - 기본 인원과 같아지면 행을 지운다 — 행이 있다는 것 자체가 "이 날은 다르다" 는 뜻이어야 한다.
- **bookings**: id, trip_id, type(enum: flight|rentcar|hotel|airbnb|tour), title, start_at, end_at, ref_no, link_url, voucher_path, amount(numeric, nullable), currency(text, 'AUD'|'KRW', default 'AUD'), amount_note, created_by
  - `amount` 이 null = 아직 예약 전. 예산 합계에서 "미정" 으로 빠진다. `amount_note` 는 "1인당"·"총액"·"보증금 별도" 같은 금액의 단서.
- **places**: id, trip_id, google_place_id, name, lat, lng, address, rating, user_rating_count, photo_ref, photo_refs(jsonb), opening_hours(jsonb), current_opening_hours(jsonb), editorial_summary, phone, website_uri, price_level, amenities(jsonb), reviews(jsonb), details_synced_at, details_version(int), category(enum: food|cafe|sight|etc), memo(사용하지 않음 — 코멘트로 대체, 컬럼만 남김), created_by
  - `photo_refs` = 상세 화면 캐러셀용 사진 이름 배열, 최대 10장(`photo_ref` 는 그중 첫 장, 카드·마커가 계속 쓴다). `opening_hours` = `regularOpeningHours.weekdayDescriptions`(월요일 시작, 한국어), `current_opening_hours` = 공휴일 등 예외가 반영된 같은 형식. 표시할 때 current 를 우선한다.
  - `amenities` = 참인 항목만 담은 객체(`outdoorSeating`, `goodForChildren`, `allowsDogs`, `restroom`, `parking`, `freeParking`, `wheelchairAccessibleEntrance`, `reservable`, `serves*`). false 와 "정보 없음" 을 화면에서 똑같이 숨기므로 구분해 저장하지 않는다. `reviews` = 구글 리뷰 최대 5개(화면에는 3개).
  - **조회는 장소당 1회.** `details_version` 이 코드의 `DETAILS_VERSION` 보다 낮을 때만 상세 진입 시 Place Details 를 부른다. FieldMask 를 넓히면 상수를 올려 기존 장소를 한 번씩 재동기화한다. 검색→저장 시점의 Details 호출은 일부러 이 필드들을 요청하지 않는다 — 리뷰·편의정보는 요금 티어가 위(Enterprise + Atmosphere)라 상세를 열지 않는 장소까지 비싸게 조회할 이유가 없다.
  - `currentOpeningHours.openNow` 는 저장하지 않는다. 조회 시점 스냅샷이라 저장하는 순간 거짓이 된다 — "오늘 영업 여부" 는 요일별 문구에서 휴무 여부만 뽑아 쓴다.
- **itinerary_items**: id, trip_id, place_id FK, day_no(int, **0 부터** — Day 0 = 출국일), time(time), sort_hint, note(text, nullable), created_by
  - `note` = 그날 그 장소의 메모(§3.3). 같은 장소를 다른 날에 또 넣으면 계획이 다르므로 `places.memo` 가 아니라 여기에 둔다.
- **day_notes**: id, trip_id, day_no, body, created_by — Day 별 **타이틀**(한 줄 개요). itinerary_items 는 place_id 가 NOT NULL 이라 장소 없는 개요를 담을 수 없어 별도 테이블로 둔다. unique(trip_id, day_no)
- **route_segments**: id, trip_id, day_no, from_item_id, to_item_id, mode(enum: drive|transit|walk), mode_override(bool), duration_sec, distance_m, polyline, input_key, transit_lines(jsonb), transit_steps(jsonb), computed_at
  - `input_key` = `출발장소|도착장소|출발벽시계|수단` 서명. 이 값이 그대로면 Routes API 를 다시 부르지 않는다(§3.4 "장소/시간/수단 변경 시에만 재계산").
  - `transit_lines` = 노선 요약(vehicle, name) 배열, `transit_steps` = 승·하차 정류장·시각·방면·정차 수 배열. 둘 다 같은 응답에서 필드마스크만 넓혀 받는다.
- **comments**: id, place_id FK, author_id FK, body, created_at
- **place_wishlist**: id, place_id FK, text, checked(bool), created_by FK, created_at — 맛집·카페 상세의 "먹을 것". 구글이 메뉴를 API 로 주지 않아 가족이 직접 적는다. 체크(먹었다)는 가족 누구나, 삭제는 적은 본인만.
- **budget_items** (Phase 8 추가): id, trip_id, category(enum: flight|stay|tour|food|transport|shopping|etc), title, amount, currency, memo, day_no(nullable), created_by, created_at — 예약이 아닌 예상 비용(식비·교통·쇼핑 등). `day_no` 가 null 이면 여행 전체에 걸친 비용.
- **phrases** (Phase 7 추가): id, trip_id, source_text, translated_text, sort_order, is_default(bool), created_by, created_at
- RLS: 인증된 사용자(=가족)만 전체 읽기/쓰기. comments · place_wishlist · budget_items 삭제는 작성 본인만. phrases 시드(is_default=true) 는 삭제 대신 숨김.

## 5. 환경변수 (.env.local — 값은 사용자가 직접 입력, 절대 하드코딩 금지)
| 이름 | 노출 범위 | 용도 |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | 클라이언트 | Supabase 프로젝트 URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 클라이언트 | Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | **서버 전용** | admin 작업(가입 등) |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | 클라이언트 | Maps JS / Places / Maps Static (referrer 제한) |
| `GOOGLE_ROUTES_API_KEY` | **서버 전용** | Routes API |
| `GOOGLE_TRANSLATE_API_KEY` | **서버 전용** | Translation API (Phase 7) |
| `GOOGLE_VISION_API_KEY` | **서버 전용** | Vision API TEXT_DETECTION (Phase 7) |
| `ANTHROPIC_API_KEY` | **서버 전용** | 사진 번역 결과 LLM 요약 (Phase 7) |
| `INVITE_CODE` | **서버 전용** | 가입 초대 코드 |

**"서버 전용" 항목에 `NEXT_PUBLIC_` 접두사 절대 금지.**

**이미지 프록시와 referrer 제한** — `/api/places/photo`(장소 사진)와 `/api/places/staticmap`
(사진 없는 장소의 대표 지도)은 브라우저 키를 **서버에서** 쓴다. 서버 fetch 에는 Referer 가
없어 그대로 두면 Google 이 전부 403 으로 막는다(`Requests from referer <empty> are blocked`).
두 라우트는 요청을 띄운 페이지 주소를 Referer 로 실어 보낸다(`lib/places/referer.ts`) —
따라서 **배포 도메인이 키의 referrer 허용 목록에 반드시 있어야 사진이 뜬다.**

## 6. 진행 방식 — 단계별 승인 게이트 (반드시 준수)
각 Phase 완료 시 멈추고 결과 요약 + 실행 확인 방법을 보고한 뒤, 사용자 승인 후 다음 Phase 로 진행한다.
- **Phase 1** ✅ 프로젝트 스캐폴딩 + Supabase 스키마 SQL + RLS + `.env.example` + README
- **Phase 2** 🚧 인증(초대 코드 가입/로그인) + 프로필(닉네임·사진·색상) + 하단 탭 레이아웃
- **Phase 3** 저장 탭(Places 검색·저장) + 일정 배치(바텀시트) + 타임라인
- **Phase 4** 자동 동선(Routes 연동, 렌트카 기간 기반 수단 결정, 구간 캐싱) + 지도 탭
- **Phase 5** 예약함(CRUD + 링크 + PDF 업로드) + 홈 탭 조립
- **Phase 6** 코멘트 + 장소 상세 + 마무리 폴리시 + Vercel 배포 가이드
- **Phase 7** 번역 기능 (§8) — Phase 6 완료 후 착수. 하위 순서: 텍스트 번역 → 즐겨찾기 → 이미지 번역

UI 세부 디자인은 추후 UX 디자이너 피드백으로 변경될 수 있으므로, 컴포넌트를 작게 분리하고 스타일은 Tailwind 유틸 중심으로 교체 용이하게 작성한다.

## 7. 주의
- API 키·크리덴셜을 코드나 커밋에 절대 포함하지 않는다
- Routes/Translate/Vision API 호출은 서버 라우트(`/api/*`)에서만 수행 (키 노출 방지)
- 모든 화면 모바일(390px) 기준 우선, 데스크톱은 최대폭 480px 중앙 정렬

---

## 8. Phase 7 — 번역 기능

### 8.1 배경
부모님이 동행하시므로 앱 내 번역이 필요. 주 사용 상황: 식당 메뉴판 확인, 현지인에게 간단한 질문.

### 8.2 기술 선택 (확정)
- **텍스트 번역**: Google Cloud Translation API (v2 basic) — 서버 라우트에서만 호출
- **이미지 번역**: Google Cloud Vision API (TEXT_DETECTION) OCR → 추출 텍스트를 Translation API 로 번역
- 파파고·구글 렌즈는 사용하지 않음 (렌즈는 공개 API 없음)
- **백업 경로**: API 실패/오프라인 시 "구글 번역 앱으로 열기" 딥링크 버튼

### 8.3 UI 배치
- 하단 탭은 4개를 유지. **다섯 번째 탭 추가 금지**.
- 모든 화면 우하단에 고정 FAB(번역 버튼).
  - 위치: bottom-right, 하단 탭 위 16px, 우측 16px
  - 아이콘: languages / translate 계열
- FAB 탭 → 번역 화면(전체 화면 모달 또는 `/translate` 라우트)

### 8.4 번역 화면 (부모님 사용성 최우선)
- 기본 글씨 크기 **18px 이상**, 번역 결과 **22px 이상**
- **언어 선택 드롭다운 금지.** 한↔영 방향 토글 버튼 하나만.
- 화면 구성 요소는 **3개만**: 텍스트 입력창, 카메라 버튼, 방향 토글
- 결과: 원문(회색)과 번역문(강조)을 위아래로 나란히 표시
- 번역 결과에 **큰 복사 버튼** + **"크게 보기" 버튼** (화면 전체에 번역문만 대형 표시 — 직원에게 보여주는 용도)

### 8.5 즐겨찾기 문장 (핵심)
- 자주 쓰는 문장 저장, 탭 한 번에 번역문을 크게 표시
- **기본 문장 10개 시드** (한→영, 번역문을 DB 에 미리 저장하여 API 호출 없이 동작):
  1. 이거 얼마예요?
  2. 화장실 어디예요?
  3. 카드로 계산할 수 있나요?
  4. 영어를 잘 못합니다
  5. 이거 하나 주세요
  6. 포장해 주세요
  7. 사진 찍어주실 수 있나요?
  8. 여기까지 어떻게 가나요?
  9. 매운가요?
  10. 도와주세요
- 사용자가 문장을 추가/삭제 가능
- 즐겨찾기는 **localStorage 캐싱** → 오프라인(블루마운틴 등 데이터 미수신) 대비

### 8.6 이미지 번역 플로우
- 카메라 버튼 → `<input type="file" accept="image/*" capture="environment">`
- 선택된 이미지를 `/api/translate/image` 로 전송
- 클라이언트에서 긴 변 1600px 로 줄여 보내고, **화면에 띄우는 것도 그 파일**이다.
  오버레이 좌표가 그 사진 픽셀 기준이라 원본을 띄우면 EXIF 회전에서 자리가 어긋난다.
- 서버: Vision TEXT_DETECTION → 낱말 + `boundingPoly` → 줄 단위 병합 → **한 번의 배치
  호출**(`q` 배열)로 번역 → 줄마다 `{ source, translated, box }`, box 는 퍼센트 좌표.
- 결과 기본 화면: **사진(축소) + 줄별 대응 카드 목록**(원문 작게·회색 / 번역문 크게·진하게).
  카드를 누르면 사진에서 그 줄이 표시되고 사진으로 스크롤, 사진에서 줄을 누르면 그 카드로
  스크롤한다. 인식한 줄은 번역이 원문과 같더라도 **전부** 목록에 싣는다.
- 사진 위에 번역문을 덮는 오버레이는 `사진에 겹쳐 보기` 토글로 남기되 **기본은 꺼짐**.
  메뉴판처럼 줄이 촘촘하면 박스가 서로 겹쳐 오히려 못 읽는다. 겹쳐 보기에서 1배 8px 아래로
  줄어드는 줄은 글자를 넣지 않는다(자리 표시만). 확대는 핀치 줌 — 그래서 `viewport` 에
  `maximumScale` 을 두지 않는다.
- 줄 병합은 보수적으로: 애매하면 나눈다. 잘못 합친 줄은 번역문까지 엉키지만, 나뉜 줄은
  목록에서 그대로 읽힌다. (세로 중심 허용 0.4×높이, 가로 간격 허용 1.2×높이)
- **이미지는 서버에 저장하지 않는다** (메모리에서만 처리 후 폐기)

### 8.7 DB 스키마 (Phase 7 마이그레이션에서 추가)
```sql
create table public.phrases (
  id              uuid primary key default gen_random_uuid(),
  trip_id         uuid not null references public.trips(id) on delete cascade,
  source_text     text not null,
  translated_text text not null,
  sort_order      int not null default 0,
  is_default      boolean not null default false,
  hidden          boolean not null default false,
  created_by      uuid references public.profiles(id) on delete set null,
  created_at      timestamptz not null default now()
);
-- RLS: 인증 사용자 전원 read/write, 삭제는 본인 생성분만. is_default=true 는 숨김 처리로 대체.
```
`hidden` 은 구현하며 추가했다. `is_default` 문장을 지워도 마이그레이션(`0012_phrases.sql`)이
다시 심으므로, 삭제 대신 이 플래그를 세운다.

### 8.8 구현 메모 (Phase 7)
- `/api/translate` (텍스트) · `/api/translate/image` (multipart) 두 라우트에서만 키를 쓴다.
  사진은 `Buffer` 로 base64 변환해 Vision 에 넘기고 버린다 — 디스크·Storage 에 남기지 않는다.
- 즐겨찾기 목록은 받을 때마다 `localStorage["phrases:<tripId>"]` 에 통째로 저장하고,
  네트워크가 죽으면 그걸로 그린다 (`usePhrases` 의 `initialData` + queryFn catch).
- 번역 실패 시 `구글 번역 앱으로 열기` 버튼을 함께 띄운다 (`googleTranslateUrl`).
- 사진에서 글자를 못 찾으면 422 `글자를 찾지 못했어요` — 같은 버튼으로 재시도·폴백.

### 8.9 사진 요약 (LLM)
줄별 번역만으로는 메뉴판의 **잔글씨**(카드 결제 수수료 1.05%, 일요일 서비스 차지 10%,
공휴일 할증 15% 같은 것)가 목록 아래에 묻힌다. 정작 돈이 걸린 내용이라 따로 뽑아 알린다.

- 라우트: `POST /api/translate/summarize` — 입력은 **텍스트만** (`source` + 줄별 번역).
  **사진은 보내지 않는다** — OCR 이 이미 글자를 다 뽑았고, 이미지를 붙이면 비용·지연이 커진다.
- 모델: Claude Haiku 4.5 (`claude-haiku-4-5-20251001`). 별칭이 아니라 날짜가 붙은 스냅샷
  ID 를 쓴다 — 별칭은 새 스냅샷이 나오면 가리키는 대상이 바뀐다.
- provider 는 `src/lib/llm/types.ts` 의 `LlmProvider` 인터페이스 뒤에 둔다. 프롬프트·파싱
  (`src/lib/translate/summarize.ts`)은 provider 를 모르므로 나중에 갈아 끼울 수 있다.
- 응답: `{ kind: 'menu'|'sign'|'notice'|'other', summary, categories[{name,items[]}],
  cautions[], recommendations[] }`. 모델이 형식을 어길 수 있으므로 서버에서 한 번 걸러
  담는다(문자열 아닌 항목·빈 항목 제거, 개수 상한).
- 프롬프트 원칙: 한국어로 답한다 / **원문에 없는 내용은 만들지 않는다**(확실하지 않으면 비운다)
  / `cautions` 에 결제 수수료·서비스 차지·공휴일 할증·알레르기·최소 주문·예약 규정을 빠짐없이
  담는다(이 기능의 핵심) / `recommendations` 는 부모님 포함 6인 가족 기준으로 짧게.
- 호출 시점: 사진 번역이 끝나면 **자동 1회**. 버튼 없음. 결과를 상태에 담아 같은 사진에
  다시 부르지 않는다. 새 사진을 찍으면 앞 요약 요청은 `AbortController` 로 끊는다.
- UI: 사진 바로 아래, 줄 목록 위. **접지 않는다** — 접으면 못 보고 지나간다. 기다리는 동안
  스켈레톤, 실패하면 요약만 감추고 줄별 번역은 그대로 쓴다(에러 카드를 띄우지 않는다).
- 키가 없으면 503 + JSON 본문, 429 는 `잠시 후 다시 시도해 주세요`.
