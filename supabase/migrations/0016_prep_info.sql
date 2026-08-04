-- =========================================================
-- 준비 탭 — 현지 정보 · 비상 연락처 · 메모
--
-- 1) trip_local_info: 나라·도시별 상수(시차·전압·통화·팁·긴급번호)를 시드로 넣고
--    앱에서 수정 가능하게 둔다. trip 당 1행 — jsonb 는 쓰지 않는다 (동시 편집 시
--    맵 전체를 다시 쓰면 나중 쓰기가 앞 수정을 지운다). 시드는 시드니 기준.
--
-- 2) emergency_contacts: 이름·번호·메모의 CRUD. 총영사관·보험사·카드 분실신고
--    같은 것들.
--
-- 3) trip_notes: 준비 탭 자유 텍스트 메모 (trip 당 1행).
--
-- 멱등: create if not exists / add column if not exists.
-- =========================================================

-- ---------- 1) 현지 정보 ----------
create table if not exists public.trip_local_info (
  trip_id           uuid primary key references public.trips(id) on delete cascade,
  timezone_offset   text not null default '+2시간 (호주 동부 표준시)',
  voltage           text not null default '230V · 50Hz · Type I (팔자형)',
  currency          text not null default 'AUD (호주 달러)',
  tipping           text not null default '팁은 필수 아님. 만족스러우면 10% 정도.',
  emergency_number  text not null default '000 (경찰/구급/소방 공통)',
  updated_at        timestamptz not null default now()
);

alter table public.trip_local_info enable row level security;

drop policy if exists "trip_local_info_all_auth" on public.trip_local_info;
create policy "trip_local_info_all_auth" on public.trip_local_info
  for all to authenticated using (true) with check (true);

-- 시드: 첫 여행에 기본값 한 행. 이미 있으면 건드리지 않는다.
insert into public.trip_local_info (trip_id)
select id from public.trips
 where not exists (select 1 from public.trip_local_info li where li.trip_id = trips.id);

-- ---------- 2) 비상 연락처 ----------
create table if not exists public.emergency_contacts (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips(id) on delete cascade,
  title      text not null,
  phone      text,
  note       text,
  sort_order int not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_emergency_contacts_trip
  on public.emergency_contacts(trip_id, sort_order, created_at);

alter table public.emergency_contacts enable row level security;

drop policy if exists "emergency_contacts_select_auth" on public.emergency_contacts;
create policy "emergency_contacts_select_auth" on public.emergency_contacts
  for select to authenticated using (true);

drop policy if exists "emergency_contacts_insert_auth" on public.emergency_contacts;
create policy "emergency_contacts_insert_auth" on public.emergency_contacts
  for insert to authenticated
  with check (created_by is null or auth.uid() = created_by);

drop policy if exists "emergency_contacts_update_auth" on public.emergency_contacts;
create policy "emergency_contacts_update_auth" on public.emergency_contacts
  for update to authenticated using (true) with check (true);

drop policy if exists "emergency_contacts_delete_own" on public.emergency_contacts;
create policy "emergency_contacts_delete_own" on public.emergency_contacts
  for delete to authenticated
  using (created_by is null or auth.uid() = created_by);

-- 시드: 시드니 여행 기본 연락처. 이미 같은 title 이 있으면 skip.
do $$
declare
  v_trip_id uuid;
begin
  select id into v_trip_id from public.trips order by start_date limit 1;
  if v_trip_id is null then return; end if;

  insert into public.emergency_contacts (trip_id, title, phone, note, sort_order)
  select v_trip_id, s.title, s.phone, s.note, s.ord
    from (values
      ('주호주 대한민국 대사관 (캔버라)',    '+61-2-6270-4100', '평일 09:00-17:00', 0),
      ('주시드니 대한민국 총영사관',          '+61-2-9210-0200', '평일 09:00-17:00 · 야간 응급: +61-408-434-449', 1),
      ('여행자보험 긴급 연락처',              null,              '가입한 보험사 24시간 콜센터 번호를 적어 두세요', 2),
      ('카드 분실신고 (해외 통합)',           null,              '카드사별 해외 분실신고 번호 (뒷면 참조)', 3)
    ) as s(title, phone, note, ord)
   where not exists (
     select 1 from public.emergency_contacts c
      where c.trip_id = v_trip_id and c.title = s.title
   );
end $$;

-- ---------- 3) 자유 메모 ----------
create table if not exists public.trip_notes (
  trip_id    uuid primary key references public.trips(id) on delete cascade,
  body       text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.trip_notes enable row level security;

drop policy if exists "trip_notes_all_auth" on public.trip_notes;
create policy "trip_notes_all_auth" on public.trip_notes
  for all to authenticated using (true) with check (true);

insert into public.trip_notes (trip_id)
select id from public.trips
 where not exists (select 1 from public.trip_notes n where n.trip_id = trips.id);
