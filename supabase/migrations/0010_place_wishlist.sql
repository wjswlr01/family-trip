-- place_wishlist: 맛집·카페에서 "여기서 이거 먹자" 를 가족이 미리 적어 두는 목록.
--
-- 구글이 메뉴를 API 로 주지 않아서 앱이 자동으로 채울 방법이 없다. 가족이 직접 적는다.
create table if not exists public.place_wishlist (
  id         uuid primary key default gen_random_uuid(),
  place_id   uuid not null references public.places(id) on delete cascade,
  text       text not null,
  checked    boolean not null default false,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists idx_place_wishlist_place
  on public.place_wishlist(place_id, created_at);

alter table public.place_wishlist enable row level security;

-- 읽기: 가족 전원
drop policy if exists "place_wishlist_select_auth" on public.place_wishlist;
create policy "place_wishlist_select_auth" on public.place_wishlist
  for select to authenticated using (true);

-- 추가: 본인 이름으로만 (created_by 위조 방지)
drop policy if exists "place_wishlist_insert_own" on public.place_wishlist;
create policy "place_wishlist_insert_own" on public.place_wishlist
  for insert to authenticated with check (auth.uid() = created_by);

-- 수정: 가족 전원. 체크("먹었다")는 누가 눌러도 돼야 한다.
drop policy if exists "place_wishlist_update_auth" on public.place_wishlist;
create policy "place_wishlist_update_auth" on public.place_wishlist
  for update to authenticated using (true) with check (true);

-- 삭제: 적은 본인만
drop policy if exists "place_wishlist_delete_own" on public.place_wishlist;
create policy "place_wishlist_delete_own" on public.place_wishlist
  for delete to authenticated using (auth.uid() = created_by);
