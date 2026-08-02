-- =========================================================
-- 시드니 가족여행 시드 (2026-12-23 ~ 2027-01-01, DAY 0~9)
--
-- 선행: 0003_booking_type_flight.sql 을 먼저 적용할 것.
-- 이 파일은 몇 번을 다시 실행해도 안전하다(멱등).
--   - trips: 기존 행이 있으면 갱신, 없을 때만 삽입
--   - bookings: 같은 제목이 이미 있으면 건너뜀 (앱에서 수정한 값을 덮어쓰지 않음)
--   - day_notes: on conflict do nothing (앱에서 수정한 값을 덮어쓰지 않음)
--
-- ⚠ 시각 표기 규칙 — start_at / end_at 은 "현지 벽시계 시각" 이다.
--   timestamptz 컬럼이지만 항상 UTC 오프셋(+00)으로 넣고, 앱도 UTC 로 포맷한다.
--   즉 저장값 '2026-12-24 14:00+00' = 화면 표시 "12.24 14:00" = 시드니 현지 14:00.
--   이렇게 하는 이유:
--     1) 한국(KST)에서 보든 시드니(AEDT)에서 보든 같은 숫자가 보인다.
--     2) itinerary_items."time" 이 이미 타임존 없는 벽시계 time 이라 규칙이 일치한다.
--     3) 출발지·도착지 타임존이 다른 항공편(ICN 21:50 → SYD 10:05)을 각각
--        현지 시각 그대로 보여줄 수 있다.
-- =========================================================

-- ---------------------------------------------------------
-- 1. day_no 0 허용 (DAY 0 = 출국일)
-- ---------------------------------------------------------
alter table public.itinerary_items
  drop constraint if exists itinerary_items_day_no_check;
alter table public.itinerary_items
  drop constraint if exists itinerary_items_day_no_nonneg;
alter table public.itinerary_items
  add constraint itinerary_items_day_no_nonneg check (day_no >= 0);

-- ---------------------------------------------------------
-- 2. day_notes — Day 별 개요 메모
--
-- 왜 새 테이블인가: itinerary_items 는 place_id 가 NOT NULL 이라
-- 장소 없는 "그 날의 개요" 를 담을 수 없다. 실제 방문지는 사용자가
-- 앱에서 검색·저장해 채우고, 그 전까지 각 Day 의 뼈대는 이 메모가 잡는다.
-- ---------------------------------------------------------
create table if not exists public.day_notes (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips(id) on delete cascade,
  day_no     int not null check (day_no >= 0),
  body       text not null,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (trip_id, day_no)
);

alter table public.day_notes enable row level security;

drop policy if exists "day_notes_all_auth" on public.day_notes;
create policy "day_notes_all_auth" on public.day_notes
  for all to authenticated
  using (true) with check (true);

-- ---------------------------------------------------------
-- 3. trips / bookings / day_notes 시드
-- ---------------------------------------------------------
do $$
declare
  v_trip_id uuid;
  v_owner   uuid;
begin
  -- useCurrentTrip() 과 같은 기준(가장 이른 start_date)으로 "현재 여행" 을 고른다.
  select id, created_by into v_trip_id, v_owner
    from public.trips
   order by start_date, created_at
   limit 1;

  if v_trip_id is null then
    select id into v_owner from public.profiles order by created_at limit 1;
    if v_owner is null then
      raise exception 'profiles 가 비어 있습니다. 앱에서 먼저 가입한 뒤 이 시드를 실행하세요.';
    end if;
    insert into public.trips (title, start_date, end_date, created_by)
    values ('시드니 가족여행', date '2026-12-23', date '2027-01-01', v_owner)
    returning id into v_trip_id;
  else
    update public.trips
       set title      = '시드니 가족여행',
           start_date = date '2026-12-23',
           end_date   = date '2027-01-01'
     where id = v_trip_id;
  end if;

  -- ----- bookings (앱에서 수정할 가안) -----
  insert into public.bookings (trip_id, type, title, start_at, end_at, created_by)
  select v_trip_id, s.type, s.title, s.start_at, s.end_at, v_owner
    from (values
      ('flight'::public.booking_type,
       'JQ48 인천(ICN) → 시드니(SYD)',
       timestamptz '2026-12-23 21:50+00', timestamptz '2026-12-24 10:05+00'),
      ('flight'::public.booking_type,
       'JQ47 시드니(SYD) → 인천(ICN)',
       timestamptz '2027-01-01 11:40+00', timestamptz '2027-01-01 20:15+00'),
      ('hotel'::public.booking_type,
       'The York by Swiss-Belhotel (시드니 시내)',
       timestamptz '2026-12-24 14:00+00', timestamptz '2026-12-28 10:30+00'),
      ('airbnb'::public.booking_type,
       'Little Manly Beach 하버뷰 홈 (3 Bruce Avenue, Manly)',
       timestamptz '2026-12-28 15:00+00', timestamptz '2027-01-01 10:00+00'),
      -- 투어는 날짜만 확정. 08:00 은 자리표시용 — 앱에서 실제 픽업 시각으로 수정할 것.
      ('tour'::public.booking_type,
       '블루마운틴 당일투어',
       timestamptz '2026-12-27 08:00+00', null::timestamptz)
    ) as s(type, title, start_at, end_at)
   where not exists (
     select 1 from public.bookings b
      where b.trip_id = v_trip_id and b.title = s.title
   );

  -- ----- day_notes (Day 0~9 개요) -----
  insert into public.day_notes (trip_id, day_no, body, created_by)
  select v_trip_id, s.day_no, s.body, v_owner
    from (values
      (0, '출국 — 밤 비행기로 인천 출발'),
      (1, '시드니 도착 · 서큘러키 · 오페라하우스'),
      (2, '본다이~쿠지 해안 산책'),
      (3, 'QVB · 달링하버 · 시라이프'),
      (4, '블루마운틴 당일투어'),
      (5, '맨리로 숙소 이동 · 리틀맨리비치'),
      (6, '맨리비치 · 노스헤드 · Q스테이션'),
      (7, '페리 타고 타롱가동물원'),
      (8, '새해 불꽃 — 하버 명당 선점 (왕립식물원 / 노스헤드)'),
      (9, '귀국')
    ) as s(day_no, body)
  on conflict (trip_id, day_no) do nothing;
end $$;
