-- =========================================================
-- trip_day_members — 일자별 여행 인원
--
-- trips.member_count 는 "기본 인원" 으로 그대로 남긴다. 실제로는 여행 중간에
-- 인원이 바뀐다(예: Day 3 에 한 명 합류해 5 → 6명). 그 날의 1인당 금액은
-- 그 날 함께한 인원으로 나눠야 맞다.
--
-- 왜 trips 의 jsonb 맵이 아니라 별도 테이블인가:
--   1) jsonb 맵은 한 칸을 고치려면 맵 전체를 읽어 다시 쓴다. 가족 누구나
--      설정을 고칠 수 있으므로(RLS all-authenticated) 두 사람이 서로 다른 날을
--      동시에 고치면 나중 쓰기가 앞의 수정을 지운다. 행 단위 upsert 는 안 그렇다.
--   2) day_no >= 0, member_count > 0 을 DB 제약으로 지킬 수 있다.
--   3) day_notes 와 모양이 같아(trip_id, day_no, 값) RLS·훅 패턴을 그대로 쓴다.
-- 행 수는 여행 일수만큼(10 내외)이라 조회 비용은 문제가 되지 않는다.
--
-- 기본 인원과 같은 날은 행을 만들지 않는다 — 행이 있으면 곧 "이 날은 다르다".
--
-- 멱등: create if not exists / drop policy if exists.
-- =========================================================

create table if not exists public.trip_day_members (
  trip_id      uuid not null references public.trips(id) on delete cascade,
  day_no       int not null check (day_no >= 0),
  member_count int not null check (member_count > 0),
  updated_at   timestamptz not null default now(),
  primary key (trip_id, day_no)
);

alter table public.trip_day_members enable row level security;

-- 인원은 가족이 함께 맞추는 값이라 읽기·쓰기 모두 전원에게 연다 (day_notes 와 동일).
drop policy if exists "trip_day_members_all_auth" on public.trip_day_members;
create policy "trip_day_members_all_auth" on public.trip_day_members
  for all to authenticated
  using (true) with check (true);
