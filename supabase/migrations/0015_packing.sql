-- =========================================================
-- 준비물 체크리스트 — packing_items + packing_assignees
--
-- 한 아이템은 여러 명에게 배정될 수 있다 (여권은 각자 챙기고, 상비약은 엄마).
-- 아이템 자체와 "누가 챙길지" 를 분리하면 담당자 목록만 눌러 토글해도 되고,
-- 아이템 삭제 시 배정도 함께 지워진다 (on delete cascade).
--
-- 카테고리는 라벨 5개(서류/의류/전자기기/세면·의약/기타) 로 enum 화한다.
-- 자유 텍스트로 두면 오타·중복이 쌓여 필터가 흐트러진다.
--
-- 멱등: create if not exists / drop policy if exists.
-- =========================================================

do $$
begin
  if not exists (select 1 from pg_type where typname = 'packing_category') then
    create type public.packing_category as enum
      ('document','clothing','electronics','toiletry','etc');
  end if;
end $$;

create table if not exists public.packing_items (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips(id) on delete cascade,
  title      text not null,
  category   public.packing_category not null default 'etc',
  sort_order int not null default 0,
  -- 시드로 넣는 기본 아이템은 만든 사람이 없다.
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_packing_items_trip
  on public.packing_items(trip_id, sort_order, created_at);

alter table public.packing_items enable row level security;

drop policy if exists "packing_items_select_auth" on public.packing_items;
create policy "packing_items_select_auth" on public.packing_items
  for select to authenticated using (true);

drop policy if exists "packing_items_insert_auth" on public.packing_items;
create policy "packing_items_insert_auth" on public.packing_items
  for insert to authenticated
  with check (created_by is null or auth.uid() = created_by);

-- 제목·정렬·카테고리는 가족 누구든 고칠 수 있다 (오타 수정, 재정렬 등).
drop policy if exists "packing_items_update_auth" on public.packing_items;
create policy "packing_items_update_auth" on public.packing_items
  for update to authenticated using (true) with check (true);

-- 삭제는 본인이 만든 것만. 시드(created_by null)는 지울 수 없다.
drop policy if exists "packing_items_delete_own" on public.packing_items;
create policy "packing_items_delete_own" on public.packing_items
  for delete to authenticated using (auth.uid() = created_by);

-- ---------- 배정 ----------
create table if not exists public.packing_assignees (
  packing_item_id uuid not null references public.packing_items(id) on delete cascade,
  profile_id      uuid not null references public.profiles(id) on delete cascade,
  checked         boolean not null default false,
  checked_at      timestamptz,
  primary key (packing_item_id, profile_id)
);

create index if not exists idx_packing_assignees_profile
  on public.packing_assignees(profile_id);

alter table public.packing_assignees enable row level security;

-- 읽기: 가족 전원 (누가 아직 안 챙겼는지 서로 보여야 한다)
drop policy if exists "packing_assignees_select_auth" on public.packing_assignees;
create policy "packing_assignees_select_auth" on public.packing_assignees
  for select to authenticated using (true);

-- 배정 추가·삭제: 아이템을 편집할 수 있는 가족 전원.
-- (누구든 아이템을 만들 수 있고, "다른 사람에게도 부탁하는" 배정을 걸 수 있다.)
drop policy if exists "packing_assignees_insert_auth" on public.packing_assignees;
create policy "packing_assignees_insert_auth" on public.packing_assignees
  for insert to authenticated with check (true);

drop policy if exists "packing_assignees_delete_auth" on public.packing_assignees;
create policy "packing_assignees_delete_auth" on public.packing_assignees
  for delete to authenticated using (true);

-- 체크 토글: 본인 배정분만 (남의 체크를 대신 눌러 주지 않는다).
-- 갱신 가능한 컬럼은 checked / checked_at 뿐이지만 컬럼 단위 잠금은 여기서 걸지 않는다
-- (필요하면 트리거로 profile_id 변경만 막는다).
drop policy if exists "packing_assignees_update_own" on public.packing_assignees;
create policy "packing_assignees_update_own" on public.packing_assignees
  for update to authenticated
  using (auth.uid() = profile_id)
  with check (auth.uid() = profile_id);
