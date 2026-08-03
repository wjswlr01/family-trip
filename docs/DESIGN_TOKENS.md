# Design Tokens — 시드니 가족여행

정본: Claude Design 시안 (`Sydney Family Trip.dc.html`, handoff 2026-01) 의 §"디자인 토큰" / §"컴포넌트 스펙" 섹션.
프로젝트에서 하드코딩된 hex/px 값을 쓰지 말고 **여기 등록된 토큰만** 사용한다.

토큰 정의 위치: `src/app/globals.css` 의 `@theme` 블록.
Tailwind v4 가 `--color-*`, `--text-*`, `--radius-*`, `--font-*`, `--shadow-*` 를 자동으로 유틸리티(`bg-*`, `text-*`, `rounded-*`, `font-*`, `shadow-*`) 로 매핑한다.

---

## 1. 색상

### 1.1 표면 (surface)
| 토큰 | 값 | 유틸 | 용도 |
|---|---|---|---|
| `--color-bg` | `#F7F7F7` | `bg-bg` | 페이지·앱 배경 |
| `--color-card` | `#FFFFFF` | `bg-card` | 카드·시트·인풋 표면 |
| `--color-mute` | `#F7F7F7` | `bg-mute` | 인풋 mute 배경, 얇은 밴드 |
| `--color-hairline` | `#EBEBEB` | `border-hairline` | 얇은 구분선·카드 테두리 |
| `--color-divider` | `#F7F7F7` | `border-divider` | 카드 내부의 훨씬 얇은 구분선 |
| `--color-scrim` | `rgba(30,29,26,0.42)` | `bg-scrim` | 바텀시트 뒤 딤 |
| `--color-cover-scrim` | `rgba(15,14,12,0.72)` | `from-cover-scrim` | 홈 커버 사진 위 그라데이션 (흰 글씨 가독성) |
| `--color-map-base` | `#EBEBEB` | `bg-map-base` | 지도 캔버스 기본 |
| `--color-contrast` | `#111111` | `bg-contrast` / `text-contrast` | 번역 "크게 보기" 전용 최대 명도차 |

### 1.2 텍스트
| 토큰 | 값 | 유틸 | 용도 |
|---|---|---|---|
| `--color-text` | `#222222` | `text-text` | 본문·제목 (primary) |
| `--color-text-muted` | `#717171` | `text-text-muted` | 메타·라벨 (secondary/tertiary) |
| `--color-text-disabled` | `#DDDDDD` | `text-text-disabled` | placeholder, 오프라인 stroke |

### 1.3 액센트 (브랜드 블루)
| 토큰 | 값 | 유틸 | 용도 |
|---|---|---|---|
| `--color-accent` | `#378ADD` | `bg-accent` / `text-accent` | 주 브랜드 · 활성 탭 · CTA |
| `--color-accent-hover` | `#2B6EB4` | `hover:bg-accent-hover` | hover / pressed |
| `--color-accent-subtle` | `#EAF2FC` | `bg-accent-subtle` | 자기 발화 채팅 버블 · 배지 |
| `--color-accent-tint` | `#DBEAFE` | `border-accent-tint` | subtle 버블 테두리 |
| `--color-accent-disabled` | `#BFDBFE` | `disabled:bg-accent-disabled` | 비활성 CTA |

### 1.4 시맨틱
| 그룹 | 토큰 | 값 |
|---|---|---|
| Success | `--color-success` / `--color-success-subtle` / `--color-success-strong` | `#1D9E75` / `#ECFDF5` / `#047857` |
| Danger | `--color-danger` / `--color-danger-strong` / `--color-danger-subtle` / `--color-danger-subtle-border` | `#DC2626` / `#B91C1C` / `#FEF2F2` / `#FECACA` |
| Warning | `--color-warning` / `--color-warning-strong` / `--color-warning-subtle` | `#B45309` / `#92400E` / `#FEF3C7` |

### 1.4.1 Day 색 (지도 마커·경로선, 6색 순환)
| 토큰 | 값 | | 토큰 | 값 |
|---|---|---|---|---|
| `--color-day-0` | `#378ADD` | | `--color-day-3` | `#6B5BD2` |
| `--color-day-1` | `#1D9E75` | | `--color-day-4` | `#C0496F` |
| `--color-day-2` | `#D9772B` | | `--color-day-5` | `#0E7490` |

여행이 6일을 넘으므로 `day % 6` 로 순환한다. 흰 순번 숫자를 얹으므로 모두 그만큼 진하다.
개인 색상 팔레트와 값이 겹치는 것이 있지만 **쓰이는 자리가 겹치지 않는다** (Day 색은 지도 전용).
접근은 `lib/map/style.ts` 의 `dayColorToken()` / `dayColorCss()` 로만 한다.

### 1.4.2 카테고리 색 (저장 장소 핀 · 필터 칩)
| 토큰 | 값 | 카테고리 |
|---|---|---|
| `--color-cat-food` | `#E0632B` | 맛집 |
| `--color-cat-cafe` | `#8B5E3C` | 카페 |
| `--color-cat-sight` | `#7C5BD2` | 명소 |
| `--color-cat-etc` | `#6B7280` | 기타 |

Day 색과 계열을 일부러 달리 잡았다 — 지도에 "번호 마커(Day 색)" 와 "저장 핀(카테고리 색)" 이
같이 뜨므로 색으로 두 층을 구분해야 한다. 접근은 `lib/map/style.ts` 의 `catColorToken()`.

### 1.5 개인 색상 팔레트 (고정 6색)
UI 색상표와 절대 재사용하지 않는다 (아바타·댓글 전용).

| 토큰 | 값 | 의미 (시안 예시) |
|---|---|---|
| `--color-member-dad` | `#D9772B` | 아빠 |
| `--color-member-mom` | `#C0496F` | 엄마 |
| `--color-member-son` | `#6B5BD2` | 지훈 |
| `--color-member-daughter` | `#1D9E75` | 서연 |
| `--color-member-aunt` | `#B45309` | 이모 |
| `--color-member-spare` | `#2F7FBF` | 여분 |

✅ **런타임과 통일됨**: `src/lib/palette.ts` 의 `PROFILE_COLORS` 도 위와 동일한 순서·값으로 유지한다 (`/api/signup` 이 신규 가입자 색 배정에 사용). 기존 프로필의 `profiles.color` 컬럼은 마이그레이션 없이 그대로 두었으므로 (테스트 계정 한정), 옛 SPEC v1.0 팔레트로 저장된 계정은 이 6색 중 어느 것과도 매칭되지 않아 마이페이지 팔레트에서 "내 색" 하이라이트가 표시되지 않는다 — Avatar 자체는 `color` prop 으로 렌더되어 정상 동작한다. 실사용 계정을 만들 때부터는 문제되지 않는다.

---

## 2. 타입 스케일

폰트: **Pretendard** (CDN — `pretendard.min.css`). 시스템 폴백은 Apple SD Gothic Neo / Malgun Gothic.

| 토큰 | 크기 / line-height | 유틸 | 용도 |
|---|---|---|---|
| `--text-micro` | 11 / 1.4 | `text-micro` | 배지·탭 라벨 |
| `--text-caption` | 12 / 1.5 | `text-caption` | 캡션·메타 |
| `--text-label` | 13 / 1.4 | `text-label` | 폼 라벨·강조 라벨 |
| `--text-body-sm` | 14 / 1.55 | `text-body-sm` | 보조 본문·메타 라인 |
| `--text-body` | 15 / 1.55 | `text-body` | 본문 (댓글, 인풋값) |
| `--text-body-lg` | 16 / 1.35 | `text-body-lg` | 카드 제목·본문 강조 |
| `--text-h3` | 18 / 1.45 | `text-h3` | 서브 제목, **번역 본문 최소** |
| `--text-title` | 20 / 1.3 | `text-title` | 모달 제목 |
| `--text-title-lg` | 22 / 1.3 | `text-title-lg` | 화면 제목·큰 장소 이름, **번역 결과 최소** |
| `--text-display` | 26 / 1.25 | `text-display` | 여행 커버 타이틀 |

**Weight**: `400 (normal)` / `600 (semibold)` 두 단만 사용.
**한국어 룰**: `word-break: keep-all`, `text-wrap: pretty` (globals.css 전역 적용).
**숫자·영문**: `.tabular` 유틸로 `font-variant-numeric: tabular-nums`.

---

## 3. 스페이싱 (4pt 그리드)

Tailwind 기본 스케일 (`4/8/12/16/20/24 = p-1/p-2/p-3/p-4/p-5/p-6`) 을 그대로 사용.
시안 노트:
- `4` — 배지 내부, 아이콘·텍스트 간격
- `8` — 카드 사이·칩 사이
- `12` — 카드 내부 컬럼 간격
- `14` — 카드 패딩 (`p-3.5`)
- `16` — 화면 좌우 여백 (`px-4` 는 좁고 실제로는 `px-6` = 24 를 시안에서 사용함)
- `20` — 섹션 사이 세로 리듬
- `24` — 큰 블록 분리 (화면 좌우 여백)

**탭 타깃**
| 토큰 | 값 | 유틸 |
|---|---|---|
| `--spacing-tap` | 44px | `min-h-tap` |
| `--spacing-tap-translate` | 56px | 번역 화면 전용 (`.t-tap` 클래스) |

**앱 컨테이너 폭**
| 토큰 | 값 | 유틸 |
|---|---|---|
| `--container-app` | 480px | `max-w-app` |

앱은 이 폭으로 가운데 정렬한다. `fixed` 로 화면 하단·상단에 붙이는 요소
(하단 탭, 코멘트 입력창, 번역 FAB, 바텀시트) 도 같은 폭을 써야 넓은 화면에서
창 끝으로 밀려나지 않는다.

---

## 4. Radius

| 토큰 | 값 | 유틸 | 용도 |
|---|---|---|---|
| `--radius-badge` | 5px | `rounded-badge` | 배지 |
| `--radius-button` | 10px | `rounded-button` | 버튼·인풋 |
| `--radius-card` | 12px | `rounded-card` | 카드·타일 (기본) |
| `--radius-sheet` | 24px | `rounded-sheet` | 바텀시트 상단 |
| `--radius-frame` | 22px | `rounded-frame` | 폰 프레임 (프리뷰용) |
| `--radius-pill` | 9999px | `rounded-pill` | 원형 아바타·FAB |

---

## 5. Shadow

**그림자 없음이 원칙.** 층위는 hairline border + surface 명도차로 표현.
**예외는 아래 둘뿐:**

| 토큰 | 값 | 유틸 | 용도 |
|---|---|---|---|
| `--shadow-sheet` | `0 -4px 16px rgba(0,0,0,0.12)` | `shadow-sheet` | 바텀시트 상단 그림자 |
| `--shadow-fab` | `0 4px 12px rgba(0,0,0,0.18)` | `shadow-fab` | 번역 FAB (지도 위에도 떠야 한다) |

---

## 6. 번역 화면 오버라이드 (부모님 우선)

`src/app/globals.css` 하단에 `.translate-scope` 클래스로 정의. 페이지 최상단 컨테이너에 이 클래스를 붙이면 하위 요소의 텍스트 크기가 아래로 승격된다.

| 규칙 | 값 |
|---|---|
| `.translate-scope` 본문 | 18px / 1.55 |
| `.translate-scope .t-result` | 24px / 1.45 / 600 |
| `.translate-scope .t-tap` | `min-height: 56px` |
| `.translate-scope .t-lg` | 19px |
| `.translate-scope .t-md` | 17px |
| `.translate-scope .t-sm` | 16px |
| `.translate-scope .t-xs` | 15px |
| `.translate-scope input, textarea` | 18px (iOS 확대 방지 규칙이 상속을 끊어서 재지정) |

전역 스케일과 충돌 시 이 규칙이 **우선한다** (SPEC §8.4 요구).

기본 18px 는 상속으로 받으므로 본문 요소에는 클래스를 붙이지 않는다.
번역 화면 JSX 에 `text-[19px]` 같은 임의 값을 쓰지 말고 위 4단계만 쓴다 —
큰 글씨 규칙이 예외인 것은 맞지만, 그 예외도 한 곳에 모여 있어야 한다.

---

## 7. 공용 컴포넌트

`src/components/ui/` 에서 barrel export.
```ts
import {
  Avatar, AvatarStack, DayChip, PlaceCard, BookingRow, BottomSheet,
  Field, TextInput, CurrencyToggle
} from '@/components/ui';
```
그리고 `src/components/bottom-tabs.tsx` (4탭 고정).

### 7.1 `<Avatar />`
개인색 배경 + 이니셜 fallback, 이미지 있으면 이미지.
| prop | 타입 | 기본 | 설명 |
|---|---|---|---|
| `nickname` | string | — | 첫 글자를 이니셜로 |
| `color` | string (hex) | — | 개인색 배경 |
| `size` | `'sm' \| 'md' \| 'lg' \| 'xl'` | `md` | 22 / 28 / 34 / 112 |
| `avatarUrl` | string \| null | — | 있으면 이미지 렌더 |
| `ringed` | boolean | false | 마이페이지 xl 아바타에 개인색 링 |

### 7.2 `<AvatarStack />`
겹침 = -(size × 0.28), 2px 배경색 테두리, max 초과 시 `+N` 중립 칩.
| prop | 타입 | 기본 |
|---|---|---|
| `members` | `{ nickname, color, avatarUrl? }[]` | — |
| `size` | AvatarSize | `md` |
| `max` | number | 3 |

### 7.3 `<DayChip />`
높이 44 고정, 좌우 24 패딩. 활성=accent 채움+`rounded-button`, 비활성=흰 배경+hairline+`rounded-card`.
| prop | 타입 |
|---|---|
| `day` | number |
| `dateLabel?` | string (`"1.9 금"`) |
| `active?` | boolean |
| `onClick?` | () => void |

### 7.4 `<PlaceCard />`
padding 14, `rounded-card`, border hairline. 카테고리 아이콘 타일 56×56 (또는 시간 슬롯). 제목 16·600 최대 2줄. 아바타 스택 sm + 코멘트 카운트.
카테고리 아이콘·라벨은 `components/places/category.ts` 공용 맵: `food=Utensils/맛집`, `cafe=Coffee/카페`, `sight=Landmark/명소`, `etc=MapPin/기타`.
`onClick` 이 있으면 **카드 전체가 아니라 아이콘·제목 영역만** button 이 된다 — children 으로 액션 버튼이 들어오므로 카드를 통째로 감싸면 버튼이 중첩된다.

### 7.5 `<BookingRow />`
타입 아이콘 44×44, 배지 행(중립 타입 + PDF/warning). 제목 16·600, 날짜 14·400, "예약 내역 보기" 13·600 accent (44 히트 영역 확보).
타입 아이콘: `rentcar=Car`, `hotel=Building2`, `airbnb=Home`, `tour=Ticket`.
`amountLabel` 이 있으면 예약번호 아래에 굵은 `tabular` 한 줄 (`"A$1,234 (1,111,000원) · 1인당"`). 금액 미입력이면 줄 자체가 없다.

### 7.6 `<BottomSheet />`
`rounded-sheet` 상단만, `shadow-sheet`, 그랩바 40×4 `bg-text-disabled`, 하단 세이프에어리어 +26 확보.
닫는 방법 세 가지 — ESC / scrim 클릭 / **그랩바·제목 영역을 96px 아래로 스와이프**.
드래그 손잡이는 그랩바·제목까지만이다(본문까지 잡으면 시트 안 스크롤이 죽는다).
등장 애니메이션 클래스(`animate-in slide-in-from-bottom`)는 껐다 켜면 다시 재생되므로 항상 붙여 두고,
드래그 중에는 인라인 `transform`/`transition` 으로만 움직인다.
| prop | 타입 |
|---|---|
| `open` | boolean |
| `onClose` | () => void |
| `title?` | string |
| `description?` | string |
| `children` | ReactNode |
| `footer?` | ReactNode |

**`<PlaceActionSheet />`** (`components/map/`) — 지도 마커·시트 카드를 탭했을 때. 80×80
`rounded-card` 썸네일(사진 → 없으면 정적 지도 → 실패 시 카테고리 아이콘) 왼쪽, 오른쪽에
`n번째 · 카테고리` 배지 + 시각 + 평점(리뷰 수) + 주소. 아래는 `h-13` 버튼 두 개 —
`상세 보기`(`accent-subtle`) → `/places/[id]`, `길찾기`(`bg-accent`) → 구글맵 딥링크 새 창.
딥링크의 `travelmode` 는 그 장소에서 나가는 구간(마지막이면 들어오는 구간)의 수단이다.
배치된 장소와 저장만 한 장소를 함께 받으므로 place prop 은 둘의 교집합인 `MapPlace` 형이고,
순번·시각은 `placed` prop 으로 따로 받는다(없으면 `아직 일정에 없어요`).
`onAddToDay` 를 주면 아래에 `Day N 에 추가`(`bg-accent`) 한 줄이 붙고 `길찾기` 는 중립색으로
내려간다 — 한 시트에 강조 버튼이 둘이면 어느 쪽이 주 동작인지 흐려진다.

**`<AddPlaceSheet />` · `<DayNoteSheet />`** (`components/map/`) — 시트 리스트 아래의
`장소 추가` / `메모 추가` 가 연다. 전자는 저장함에서 아직 그 날에 없는 장소만 골라 보여 주고
(새 장소 검색은 `/saved` 로 링크만 — 지도 위에서 검색까지 열면 시트가 세 겹이 된다),
시간은 마지막 일정 +1시간(비어 있으면 10:00)으로 잡는다. 후자는 `day_notes` 한 줄 메모이고
**비우고 저장하면 삭제** 다(별도 삭제 버튼 없음).

### 7.7 `<TransitSegment />` (Phase 4)
타임라인 카드 사이의 이동 구간. `components/itinerary/transit-segment.tsx`.
수단 아이콘(`drive=Car`, `transit=TrainFront`, `walk=Footprints`, 페리 포함 시 `Ship`) + `caption` 12·400 muted
로 `"차량 12분 · 5.4km"`. 탭하면 수단이 차량→대중교통→도보로 순환하며 `mode_override` 로 저장된다.
배지: `예상`(warning-subtle, 여행일 시간표 미공개) / `직접 지정`(mute).
오른쪽에 `<DirectionsLink compact />` (§7.8.2) 를 나란히 둔다 — 토글 버튼 안에 넣으면 버튼 중첩이 된다.

### 7.8 지도 탭 (Phase 4 · Phase 9 재구성)
`app/(app)/map/map-tab.tsx` + `components/map/day-sheet.tsx`.
**지도 위로 시트가 올라오는 2층 구조** (SPEC §3.4.1): 스테이지는
`h-[calc(100dvh-var(--spacing-tabbar))]` 에서 헤더를 뺀 나머지고, 지도가 `absolute inset-0` 로
스테이지를 다 채우고 `<DaySheet />` 가 `top` 픽셀만 바꿔 그 위를 덮는다.
스냅은 `SHEET_SNAPS = { map: .78, mid: .35, list: .1 }` — 값은 시트 **위쪽 끝**의 비율이라
기본값 `mid` 에서 지도가 35% 다. 드래그 손잡이는 시트 헤더뿐(본문까지 잡으면 스크롤이 죽는다)이고
`touch-none` 을 붙인다. 놓으면 가장 가까운 스냅으로 붙는다.
시트가 덮는 만큼 `fitBounds` 의 `bottom` 여백을 주고(스냅이 바뀔 때만 다시 계산), 지도가 너무
좁아지지 않게 세로 여백을 `stageH - 140` 으로 제한한다. 줌 컨트롤은 `RIGHT_TOP`(기본 우하단은
시트에 가린다), `gestureHandling: 'greedy'`(좁은 띠에서 두 손가락을 요구하면 이동이 막힌다).

마커·폴리라인 색은 **Day 별** 로 `--color-day-0..5` 를 6색 순환한다 (`lib/map/style.ts`).
수단은 **선 스타일로만** 구분한다 (SPEC §3.4): 차량 실선 / 대중교통 16px 간격 점선 /
도보 8px 간격 짧은 점선. Canvas API 에는 Tailwind 클래스를 못 쓰므로 `cssVar()` 로 토큰 값을
읽는다 (hex 하드코딩 금지 유지).

시트 리스트의 장소 행(`PlaceRow`)은 `[순번 배지] 이름 · 시간 / 카테고리 · 주소 / 메모` 3줄이다.
- **카테고리 라벨** 은 `catColorCss()` + `font-semibold` — 레이어 필터 칩과 같은 색이어야 눈에 걸린다
  (주소와 같은 muted 회색이면 묻힌다). 뒤따르는 ` · 주소` 는 muted 그대로.
- **메모**(`itinerary_items.note`) 는 `text-caption` + `line-clamp-2`, 없으면 `text-text-disabled` 로 `메모 추가`.
  입력은 장소 액션 시트의 메모 줄 → 일정 수정 시트(§7.8.4).
- 리스트 아래 Day 개요 버튼은 **`타이틀 추가` / `타이틀 수정`** 이다 — 장소 메모와 용어를 분리했다.

### 7.8.1 구간 정보 행 (Phase 9 — 경로 라벨 칩 대체)
경로선 위에 뜨던 라벨 칩(`route-label-layer.tsx`)은 **없앴다.** 겹침이 심해 읽히지 않았다.
그 내용은 시트 리스트의 카드 **사이** 로 옮겼다 (`SegmentRow`):
`text-caption` + 14px 아이콘 + `--color-text-disabled` 세로선 한 칸 +
`648m · 버스 333 22분`. 대중교통 노선명은 `transitSummary()` 가 만들고(환승은 `외 N회 환승`),
아이콘은 `components/routes/icons.ts` 공용 맵 (페리 `Ship` / 기차·전철 `TrainFront` / 버스 `Bus` /
차량 `Car` / 도보 `Footprints`). 추정값이면 `예상` 배지(`bg-warning-subtle`).
탑승 안내가 있는 구간은 탭하면 `.collapsible` 로 `<TransitGuide />` 가 펼쳐진다 —
칩을 없앤 뒤에도 노선·정류장을 볼 곳이 필요하다.
선 스타일 범례도 함께 없앴다: 수단이 이 행에 글자로 적히므로 범례가 중복이다.

### 7.8.2 `<TransitGuide />` · `<DirectionsLink />` (Phase 4)
`components/routes/`. 구간 정보 행을 펼쳤을 때의 탑승 안내:
`승차 정류장 + 출발시각` / `아이콘 + 수단 노선명 + (방면) + N정거장` / `하차 정류장 + 도착시각`,
도보 구간은 `도보 7분`. 시각은 `formatTripClock` 으로 여행지(시드니) 기준 24시간제 `tabular`.
추정 시각일 때는 마지막에 caption 으로 알린다.
`<DirectionsLink />` 는 구글맵 길찾기 딥링크(새 탭). 실시간 운행정보 API 는 붙이지 않는다 —
여행일이 멀어 실시간 데이터가 없고 현지에서는 구글맵 앱이 가장 정확하다.
바텀시트에서는 텍스트 버튼(`min-h-11` + hairline 테두리), 타임라인에서는 자리가 좁아 아이콘만
(`compact`, `w-9`, `aria-label` 로 이름 제공).

### 7.8.3 레이어 필터 · 저장 장소 핀 (Phase 9)
`components/map/map-filters.tsx` — 스테이지 위 `absolute inset-x-0 top-0` 에 겹치는 칩 줄.
`[일정] [맛집] [카페] [명소] [기타]` 다중 토글 (SPEC §3.4.1). 칩은 `h-8` `rounded-pill`
`text-caption` + 14px 아이콘, 꺼짐은 `border-hairline bg-card` muted, 켜짐은 흰 글씨 + 배경색
(일정은 accent, 카테고리는 그 카테고리 색). 지도 위에 뜨므로 `shadow-fab`, 좁은 화면 대비
`no-scrollbar` 가로 스크롤, 오른쪽 `pr-14` 는 `RIGHT_TOP` 줌 컨트롤 자리다.
오류 카드는 칩 줄에 가리지 않게 `top-16` 으로 내렸다.

저장 장소 마커는 `lib/map/saved-pin.ts` 의 `savedPinUrl()` 이 만드는 SVG 데이터 URL 이다
(21×27, 속은 `--color-card` 로 비우고 테두리·글리프만 카테고리 색 → 채워진 번호 마커보다 연하다).
글리프는 lucide 의 `Utensils`/`Coffee`/`Landmark` path 를 옮겨 담았다(`기타` 는 핀 안에 핀을
넣으면 안 읽혀 점으로 대신). 데이터 URL 안에서는 CSS 변수가 풀리지 않으므로 색은
`cssVar(catColorToken())` 로 미리 뽑아 넘긴다. `anchor` 는 꼬리 끝, `zIndex: 5`(번호 마커는 10).
뷰포트(`idle` 시점의 `map.getBounds()`) 안에 있는 장소만 마커를 만들고, 클러스터링은 하지 않는다.

### 7.8.4 장소 메모 (Phase 9)
`itinerary_items.note` 를 고치는 길은 하나다 — `<PlaceActionSheet />` 의 메모 줄을 탭하면
`<ItineraryItemSheet />` 가 메모 칸에 초점을 두고 열린다(`focusNote`). 시트를 새로 만들지 않은 이유:
Day·시각·삭제와 `useUpdateItineraryItem` 배선이 이미 그 시트에 다 있다.
- 액션 시트의 메모 줄 — `rounded-card bg-mute` + `StickyNote` 14px + 본문(`whitespace-pre-wrap`) + `Pencil`.
  비어 있으면 muted 로 `메모 추가 — 여기서 뭘 할지 적어두세요`.
- 시트의 입력 — `rows={2}` `maxLength={300}` `resize-none` textarea, 포커스 시 `border-accent`.
  비우고 저장하면 `null` 로 지워진다(빈 문자열을 넣지 않는다).

### 7.8.5 저장 탭 지도 `<SavedPlacesMap />` (Phase 9)
`components/map/saved-places-map.tsx` + `app/(app)/saved/saved-tab.tsx`.
목록 위에 지도를 **고정하지 않고 바꿔치기**한다 — 저장 탭은 훑어 내리는 화면이라 상단 고정 지도는
목록을 늘 밀어내고, 좁은 띠에서는 핀이 겹쳐 위치가 오히려 안 읽힌다.
- 전환은 헤더 제목 줄 우측의 분절 컨트롤(`bg-mute p-0.5 rounded-button` + `h-9` 버튼 2개,
  켜진 쪽만 `bg-card`). 아이콘은 `List` / `MapPinned` — lucide 의 `Map` 은 전역 `Map` 생성자를 가린다.
- 지도 모드에서만 부모가 `h-[calc(100dvh-var(--spacing-tabbar))] overflow-hidden` 을 걸고,
  컴포넌트 자신은 `relative flex-1` 로 높이를 부모에게 맡긴다.
- 핀은 지도 탭의 저장 레이어(`savedPinUrl`, §7.8.3)를 그대로 재사용한다. 카테고리 필터도 목록과 공유하고
  필터된 목록에 `fitBounds`(여백 32) 하므로 **뷰포트 컬링이 필요 없다**(한 곳뿐이면 `setZoom(15)`).
- 마커 탭 → 목록 모드로 돌아가 그 카드로 `scrollIntoView` + `ring-2 ring-accent`. 별도 액션 시트를
  만들지 않았다 — 카드에 [일정에 넣기]·삭제·상세 진입이 이미 다 있고, 지도 탭의 액션 시트는
  `placed`(순번·시각) 전제가 있어 저장 탭에서 뜻이 맞지 않는다.
- 부모의 인라인 콜백으로 마커를 매 렌더 다시 만들지 않게 `selectRef` 에 최신 콜백만 갈아 끼운다.

### 7.9 `<BottomTabs />` (재작성)
4탭 고정. 활성 라벨 13·600 accent, 비활성 14·400 muted. 높이 84 + 세이프에어리어 22.
높이는 `--spacing-tabbar`(= `env(safe-area-inset-bottom) + 75px`) 로도 노출한다. 화면 하단에 고정하는
요소(장소 상세의 코멘트 입력창)는 이 값만큼 띄운다.

### 7.10 장소 상세 `/places/[id]` (Phase 6)
`app/(app)/places/[id]/`. 상단 sticky 헤더(뒤로 `ChevronLeft` 44×44 + 장소명 1줄) →
사진 캐러셀 → 이름·배지(카테고리·평점·가격대)·요약·주소·연락처·[구글맵으로 이동] → [자세히 보기]
(영업시간·편의정보·구글 리뷰) → 가족 코멘트 → **[일정에 추가]** → (맛집·카페) 먹을 것.
- **`<PhotoCarousel />`** — `aspect-[4/3]`, `snap-x snap-mandatory` 가로 스와이프, 최대 10장, 하단 도트
  (현재 `w-4 bg-white`, 나머지 `w-1.5 bg-white/60`).
  사진이 없는 장소(자연보호구역 등 구글에 사진이 아예 없는 경우)는 정적 지도를 대표 이미지로 쓰고
  좌하단에 "등록된 사진이 없어 지도로 대신 보여드려요" 캡션을 얹는다.
  정적 지도까지 실패하면(키에 Maps Static API 미허용) `bg-hairline` + 카테고리 아이콘 40px.
- **요약·연락처** — `editorialSummary` 는 배지 줄 아래 `body-sm` muted 한 문단. 전화(`tel:`)·웹사이트는
  accent 색 인라인 링크, 값이 없으면 줄 자체를 렌더하지 않는다. 가격대는 `$`~`$$$$` (무료는 "무료").
- **`<AmenityChips />`** — `rounded-pill` + hairline 테두리 + `caption`, 아이콘 14px muted.
  구글이 **참**이라고 알려 준 항목만 렌더한다(false 와 "정보 없음" 을 구분하지 않는다).
  주차는 무료/유료를 칩 하나로 합쳐 `무료 주차` 또는 `주차` 로만 표시.
- **영업시간** — `weekdayDescriptions`(월요일 시작) 를 그대로 나열하고 오늘 요일만 `text` + 600,
  나머지는 muted. 제목 옆 배지에 오늘치를 요약(휴무면 `danger-subtle`, 아니면 `accent-subtle`).
  오늘 판정은 여행지(시드니) 타임존 기준(`todayWeekdayIndex`).
- **구글맵으로 이동** — 연락처 줄 아래 `h-12` 전체폭 hairline 버튼(`ExternalLink`).
  **장소 정보** 딥링크(`placeInfoUrl` → `/maps/search/?api=1&query=…&query_place_id=…`)라 사진·메뉴·리뷰가 있는
  화면이 열린다. 길찾기(`/maps/dir/`)와 헷갈리지 않게 아이콘도 `Navigation` 이 아니다.
  메뉴도 이 링크가 대신한다 — 구글이 메뉴를 API 로 주지 않아 결국 같은 화면이어서 별도 버튼을 없앴다.
  식사 시간대(아침·점심·저녁)는 별도 줄을 만들지 않고 편의정보 칩에서 같이 보여 준다.
- **일정에 추가** — `h-12` 전체폭. 미배치면 accent, 배치됐으면 `일정에서 보기`(accent-subtle) + 배정 Day·시각 한 줄.
  **접는 영역(`자세히 보기`) 밖, 가족 코멘트 바로 아래**에 둔다 — 이 화면의 결론이라 접힌 채로는 못 찾는다.
- **`<WishlistSection />` (먹을 것)** — 맛집·카페 전용. `components/places/wishlist-section.tsx`.
  hairline `rounded-card` 한 덩어리 안에 행을 쌓고 행 사이만 hairline. 행 = 체크박스 24×24
  (`rounded-badge`, 체크 시 accent 채움) + 텍스트(체크되면 `line-through` muted) +
  적은 사람 `<Avatar size="sm" />` + 본인 것만 `Trash2`. 제목 옆에 `먹은 수/전체`.
  입력은 코멘트와 달리 고정하지 않고 목록 바로 아래 인라인(`bg-mute` 인풋 + accent `Plus` 44×44).
  낙관적 추가 행은 `opacity-60`, 삭제 아이콘은 서버 응답 후에 나타난다.
- **`<GoogleReviews />`** — 3개까지. 가족 코멘트(버블)와 헷갈리지 않도록 `구글 리뷰` 라벨을 달고
  hairline 테두리 `rounded-card` 로 형태를 다르게 한다. 본문은 `line-clamp-5`.

### 7.11 `<CommentSection />` (Phase 6)
`components/comments/comment-section.tsx`. 채팅 버블 목록 + 하단 고정 입력창.
- 버블 최대폭 248, `rounded-card`. 본인은 우측 정렬 + `bg-accent-subtle`, 남은 좌측 + `bg-card` + hairline
  + `<Avatar size="md" />`. 머리말은 `micro`(11) muted 로 `닉네임 · 상대시간`.
- 낙관적으로 추가된 행은 `opacity-60`, 삭제 아이콘은 서버 응답 후에 나타난다.
- 삭제는 본인 것만, 버블 옆 `Trash2` 32×32 (길게 누르기 대신 아이콘 — 오탭이 덜하다).
- 입력창은 `fixed` + `bottom-[var(--spacing-tabbar)]`, `max-w-[480px]` 중앙 정렬, `bg-mute` 인풋 +
  accent 전송 버튼 44×44. 목록 하단에 `--spacing-tabbar + 24` 만큼 패딩을 둬 마지막 코멘트가 가리지 않게 한다.

### 7.12 예산 `/budget` (Phase 8)
`app/(app)/budget/`. 뒤로 버튼 sticky 헤더 → 총액 카드 → 환율 카드 → 카테고리 아코디언 → `항목 추가`.
- **금액 표기** (`src/lib/money.ts`) — AUD 는 `A$1,234`, 원화는 `1,234,000원`, 둘 다 천 단위 구분 + `tabular`.
  `formatMoney` 는 AUD 에 원화 환산을 괄호로 덧붙인다. 통화가 섞이므로 **합계는 AUD 로 모으고** 표시할 때 환율을 곱한다.
- **총액 카드** — `title-lg` AUD + 그 아래 `body` 원화. 구분선 아래 `1인당 (N명)`.
  미정이 있으면 `bg-warning-subtle` 안내 줄을 카드 안에 둔다 (합계 옆이 아니라 안 — 합계만 보고 믿지 않게).
- **환율 카드** — 우측 숫자 입력 24폭 + "원". 타이핑하는 동안은 로컬 값으로 화면 전체를 즉시 다시 계산하고,
  `onBlur` 에 한 번만 저장한다 (키 입력마다 쓰지 않는다). 저장은 `useUpdateTrip` 의 낙관적 갱신.
- **카테고리 아코디언** — 카드 하나 안에 행을 쌓고 행 사이만 hairline. 한 번에 하나만 펼친다.
  행 = 아이콘 타일 36×36 + 라벨·건수 + (미정 N건) + 우측 소계(AUD 위 / 원화 아래) + `ChevronDown` 회전.
  펼친 목록은 `bg-mute/40` 로 한 단 들여쓴 느낌을 준다.
- **항목 행** — 예약함에서 온 항목은 앞에 accent `Receipt` 아이콘을 달고 탭하면 `/home#booking-<id>` 로 이동한다.
  직접 적은 항목은 탭하면 수정 시트가 열린다. 금액 미입력은 muted `미정`.
- **`<BudgetItemSheet />`** — `components/budget/budget-item-sheet.tsx`. 분류 칩 7개 → 항목 → 금액+`<CurrencyToggle />`
  → 일차(`여행 전체` + Day 칩) → 메모. 편집 모드에서만 삭제 버튼. 레이아웃은 `<BookingSheet />` 와 동일 규칙.
- **홈 요약 카드** — 탭이 4개로 고정이라 예산은 홈에서 들어간다. `Wallet` 타일 + `예산` + 총액(AUD) +
  `1인당 …` + `ChevronRight` 한 줄. 원화 환산·미정 건수 같은 내역은 `/budget` 에서만 본다
  (홈은 훑어보는 화면이라 숫자를 두 개까지만 얹는다).

### 7.13 번역 `/translate` · `<TranslateFab />` (Phase 7)
부모님(60~70대)이 주 사용자다. 이 화면만은 전역 타입 스케일 대신 §6 `.translate-scope` 를 쓴다.
- **`<TranslateFab />`** — `components/translate-fab.tsx`. 탭은 4개 고정이라 FAB 로 넣는다.
  56×56 `rounded-pill bg-accent` + `shadow-fab`, 하단 탭 위 16px / 우측 16px.
  앱 컨테이너가 `max-w-app` 가운데 정렬이므로 `fixed` 를 그대로 쓰면 넓은 화면에서 창 끝에 붙는다 —
  같은 폭의 `pointer-events-none` 레이어를 깔고 그 안에서 오른쪽 정렬한다. `/translate` 에서는 렌더하지 않는다.
- **방향 토글** — 드롭다운 금지. 버튼 하나에 `한국어 → English` / `English → 한국어` 를 글자로 적고
  누르면 뒤집는다 (아이콘만으로 방향을 유추하게 두지 않는다).
- **결과 카드** — 사진(있으면) → 원문 `.t-sm` muted → 번역문 `.t-result` 순서로 쌓는다. 사진 위 오버레이는 없다.
  아래에 `복사`(누르면 1.5초간 `복사했어요`) 와 accent `크게 보기` 를 반반.
- **`<BigView />`** — `components/translate/big-view.tsx`. 전체 화면 `bg-card` + `text-contrast` (최대 대비).
  48px 에서 시작해 넘치면 32px 까지 2px 씩 줄여 맞추고, `resize` 마다 다시 맞춘다(가로 방향 대응).
  버튼은 하단 `닫기` 하나뿐.
- **자주 쓰는 문장** — 행 전체가 탭 타깃(`.t-tap`)이고 누르면 곧바로 `<BigView />`. 우측 `X` 는 목록에서 빼기.
  기본 문장(`is_default`)은 삭제 대신 `hidden=true` — 마이그레이션이 다시 심어도 안 돌아온다.

### 7.14 홈 탭 조립 · 여행 설정 (Phase 5 마감 · Phase 9 알림)
홈은 **보는 화면**이다. 설정·편집 컨트롤은 얹지 않고 마이페이지로 넘긴다.
순서: 커버 → 가족 아바타 줄 → 다음 일정 → 예약함 → 예산 요약.
- **`<TripCover />`** — `app/(app)/home/trip-cover.tsx`. `aspect-4/3` full-bleed
  (좌우 여백 없음 — 그래서 홈 컨테이너는 패딩을 갖지 않고 각 섹션이 `px-6` 을 가진다).
  하단 절반에 `bg-linear-to-t from-cover-scrim` 스크림을 깔고 그 위에 D-day 배지 · 여행 제목
  (`text-display`) · 날짜 범위를 흰 글씨로 얹는다. 사진 얼굴이 어두워지지 않게 스크림은 하단 절반만.
  커버 전체가 사진 교체 탭 타깃(`z-10`)이고, 우측 상단 카메라·종 버튼이 그 위(`z-20`)에 뜬다
  (버튼 중첩을 피하려고 형제 요소로 겹친다). 커버가 없으면 업로드 유도 placeholder 를 띄우고
  제목 블록은 이미지 아래에 `text-title-lg text-text` 로 내려 쓴다.
  업로드는 Storage `covers` (public) → `getPublicUrl` → `trips.cover_url`.
- **D-day** — `tripDday()` (`lib/hooks/use-current-trip.ts`): 출발 전 `D-142`, 여행 중 `Day N`, 끝나면 `여행 완료`.
- **가족 아바타 줄** — `<Avatar size="lg" />` + 닉네임. 내 아바타만 `ringed` 이고 `/profile` 로 간다
  (기존 홈 헤더의 프로필 아이콘을 대체).
- **다음 일정** — 아직 지나지 않은 첫 일정이 속한 Day 를 앞에서 3개. 일정 시각은 현지 벽시계라
  한국에서 볼 때 기준이 조금 어긋나지만 미리보기라 감수한다 (정확한 순서는 일정 탭).
- **`<ActivityBell />` (Phase 9)** — `app/(app)/home/activity-bell.tsx`. 커버 우측 상단, 카메라 버튼과 같은
  `h-11 w-11 rounded-pill bg-card/85 shadow-fab backdrop-blur-sm`. 예전 톱니 자리를 대신한다 —
  설정은 한 번 맞추면 끝이고, 매일 보는 것은 가족이 무엇을 했는지다.
  - 새 활동이 있으면 종 위에 `h-2.5 w-2.5 rounded-full bg-danger border-2 border-card` 점.
    내가 한 활동으로는 켜지 않고, 기준 시각은 `localStorage` (`activity-seen:{tripId}`).
  - 시트는 `<BottomSheet title="가족 활동" description="최근 30건">` + `max-h-[60vh]` 내부 스크롤.
    행 = `<Avatar size="lg" />` + `"{닉네임}님이 … · 2시간 전"` 한 문단(`text-body-sm`, 닉네임만 `text-text` 600).
    열기 직전 확인 시각보다 새로운 남의 활동은 행 배경을 `bg-accent-subtle` 로 표시한다.
  - 문구는 `activityText()` 가 만든다. 을/를은 한글 받침으로 고르고 영문 상호는 받침 없는 쪽(`를`)으로 읽는다.
- **여행 설정 `/trip-settings`** — 여행 단위 값을 두는 곳. 마이페이지가 "나" 라면 여기는 "이 여행".
  여행 인원 스테퍼가 홈에서 여기로 옮겨왔다 (예산 계산에는 계속 쓰이므로 값은 그대로 유지).
  진입은 **마이페이지 하단의 "여행 설정" 줄**(`h-13` hairline + `Settings`/`ChevronRight`), 뒤로는 `/profile`.

---

## 8. SPEC 과의 차이 (기록)

| 항목 | SPEC v1.1 | Claude Design 시안 | 이 브랜치의 채택안 |
|---|---|---|---|
| 4번째 하단 탭 | **저장** | 마이 (마이페이지) | **저장** 유지 (SPEC 우선). 마이페이지는 홈 아바타 아이콘으로 접근. 시안의 시각 스타일만 채택. |
| 개인색 팔레트 (6색) | (v1.0) `#378ADD, #1D9E75, #D85A30, #7F77DD, #BA7517, #D4537E` | `#D9772B, #C0496F, #6B5BD2, #1D9E75, #B45309, #2F7FBF` | **시안값으로 통일.** CSS 토큰 (`--color-member-*`) 과 런타임 `src/lib/palette.ts` 의 `PROFILE_COLORS` 모두 시안 6색. SPEC.md §3.1 도 시안값으로 갱신됨. 옛 SPEC 팔레트로 저장된 테스트 계정은 마이페이지에서 "내 색" 하이라이트가 안 뜨지만 아바타 자체는 그 색으로 정상 렌더됨 (실사용 계정부터는 문제되지 않음). |
| 하단 탭 스타일 | 미정 | 84h + safe-area, 활성 accent | 시안값 채택 |
| Pretendard | 미명시 | CDN import | CDN import 채택 |

Phase 3+ 진행 시 이 문서를 갱신할 것.
