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
| `--color-map-base` | `#EBEBEB` | `bg-map-base` | 지도 캔버스 기본 |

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

### 1.5 개인 색상 팔레트 (고정 6색)
UI 색상표와 절대 재사용하지 않는다 (아바타·댓글·지도 마커 전용).

| 토큰 | 값 | 의미 (시안 예시) |
|---|---|---|
| `--color-member-dad` | `#D9772B` | 아빠 |
| `--color-member-mom` | `#C0496F` | 엄마 |
| `--color-member-son` | `#6B5BD2` | 지훈 |
| `--color-member-daughter` | `#1D9E75` | 서연 |
| `--color-member-aunt` | `#B45309` | 이모 |
| `--color-member-spare` | `#2F7FBF` | 여분 |

> ⚠️ **런타임 팔레트와의 차이**: 현재 `src/lib/palette.ts` 의 `PROFILE_COLORS`
> (SPEC v1.1 §3.1 초기값) 는 위 시안 팔레트와 다르다.
> `PROFILE_COLORS` 는 `/api/signup` 에서 색상 자동 배정에 쓰이며, 기존 가입 계정의
> `profiles.color` 값과 정합성을 유지하기 위해 **이 브랜치에서는 수정하지 않았다.**
> 시안 팔레트로 마이그레이션하려면 별도 Phase 에서:
> (a) `PROFILE_COLORS` 를 시안 값으로 교체,
> (b) 기존 프로필의 `color` 컬럼을 최근접 시안 색으로 매핑하는 SQL 마이그레이션,
> 두 가지를 함께 처리해야 한다.
> Avatar 컴포넌트는 `color` 를 prop 으로 받으므로 개별 프로필 색이 무엇이든 정상 렌더된다.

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
**단 하나의 예외:**

| 토큰 | 값 | 유틸 | 용도 |
|---|---|---|---|
| `--shadow-sheet` | `0 -4px 16px rgba(0,0,0,0.12)` | `shadow-sheet` | 바텀시트 상단 그림자 |

---

## 6. 번역 화면 오버라이드 (부모님 우선)

`src/app/globals.css` 하단에 `.translate-scope` 클래스로 정의. 페이지 최상단 컨테이너에 이 클래스를 붙이면 하위 요소의 텍스트 크기가 아래로 승격된다.

| 규칙 | 값 |
|---|---|
| `.translate-scope` 본문 | 18px / 1.55 |
| `.translate-scope .t-result` | 24px / 1.45 / 600 |
| `.translate-scope .t-tap` | `min-height: 56px` |

전역 스케일과 충돌 시 이 규칙이 **우선한다** (SPEC §8.4 요구).

---

## 7. 공용 컴포넌트

`src/components/ui/` 에서 barrel export.
```ts
import {
  Avatar, AvatarStack, DayChip, PlaceCard, BookingRow, BottomSheet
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
카테고리 아이콘: `food=Utensils`, `cafe=Coffee`, `sight=Landmark`, `etc=MapPin`.

### 7.5 `<BookingRow />`
타입 아이콘 44×44, 배지 행(중립 타입 + PDF/warning). 제목 16·600, 날짜 14·400, "예약 내역 보기" 13·600 accent (44 히트 영역 확보).
타입 아이콘: `rentcar=Car`, `hotel=Building2`, `airbnb=Home`, `tour=Ticket`.

### 7.6 `<BottomSheet />`
`rounded-sheet` 상단만, `shadow-sheet`, 그랩바 40×4 `bg-text-disabled`, ESC/scrim 클릭으로 닫힘, 하단 세이프에어리어 +26 확보.
| prop | 타입 |
|---|---|
| `open` | boolean |
| `onClose` | () => void |
| `title?` | string |
| `description?` | string |
| `children` | ReactNode |
| `footer?` | ReactNode |

### 7.7 `<BottomTabs />` (재작성)
4탭 고정. 활성 라벨 13·600 accent, 비활성 14·400 muted. 높이 84 + 세이프에어리어 22.

---

## 8. SPEC 과의 차이 (기록)

| 항목 | SPEC v1.1 | Claude Design 시안 | 이 브랜치의 채택안 |
|---|---|---|---|
| 4번째 하단 탭 | **저장** | 마이 (마이페이지) | **저장** 유지 (SPEC 우선). 마이페이지는 홈 아바타 아이콘으로 접근. 시안의 시각 스타일만 채택. |
| 개인색 팔레트 (6색) | `#378ADD, #1D9E75, #D85A30, #7F77DD, #BA7517, #D4537E` | `#D9772B, #C0496F, #6B5BD2, #1D9E75, #B45309, #2F7FBF` | CSS 토큰 (`--color-member-*`) 은 **시안값**. `src/lib/palette.ts` 의 런타임 `PROFILE_COLORS` 는 **SPEC 값 유지** (기존 프로필과의 정합성). §1.5 각주 참고. |
| 하단 탭 스타일 | 미정 | 84h + safe-area, 활성 accent | 시안값 채택 |
| Pretendard | 미명시 | CDN import | CDN import 채택 |

Phase 3+ 진행 시 이 문서를 갱신할 것.
