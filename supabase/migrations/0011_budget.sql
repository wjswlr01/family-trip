-- =========================================================
-- Phase 8 — 계획 예산
--
--  1) bookings 에 금액 3종 (예약 전 항목은 비워 둘 수 있어야 해서 nullable)
--  2) trips.krw_per_aud — 환율 API 를 붙이지 않고 사용자가 앱에서 직접 고친다
--  3) budget_items — 예약이 아닌 예상 비용(식비·교통·쇼핑 등)
--
-- 멱등: add column / create if not exists / drop policy if exists.
-- =========================================================

-- ---------- 1) bookings 금액 ----------
alter table public.bookings
  add column if not exists amount      numeric(12, 2),
  add column if not exists currency    text not null default 'AUD',
  add column if not exists amount_note text;

alter table public.bookings drop constraint if exists bookings_currency_allowed;
alter table public.bookings
  add constraint bookings_currency_allowed check (currency in ('AUD', 'KRW'));

alter table public.bookings drop constraint if exists bookings_amount_nonneg;
alter table public.bookings
  add constraint bookings_amount_nonneg check (amount is null or amount >= 0);

-- ---------- 2) 환율 ----------
-- 환율 API 를 쓰지 않는다. 여행 계획 단계의 어림 계산이라 실시간 정확도가 필요 없고,
-- 가족이 "이 환율로 잡자" 하고 합의한 값이 오히려 예산에 맞다.
alter table public.trips
  add column if not exists krw_per_aud numeric(10, 2) not null default 900;

alter table public.trips drop constraint if exists trips_krw_per_aud_positive;
alter table public.trips
  add constraint trips_krw_per_aud_positive check (krw_per_aud > 0);

-- ---------- 3) budget_items ----------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'budget_category') then
    create type public.budget_category as enum
      ('flight','stay','tour','food','transport','shopping','etc');
  end if;
end $$;

create table if not exists public.budget_items (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips(id) on delete cascade,
  category   public.budget_category not null,
  title      text not null,
  amount     numeric(12, 2) not null,
  currency   text not null default 'AUD',
  memo       text,
  -- 특정 일차에 귀속되는 비용이면 지정. 전체 여행에 걸친 비용은 null.
  day_no     int,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

alter table public.budget_items drop constraint if exists budget_items_currency_allowed;
alter table public.budget_items
  add constraint budget_items_currency_allowed check (currency in ('AUD', 'KRW'));

alter table public.budget_items drop constraint if exists budget_items_amount_nonneg;
alter table public.budget_items
  add constraint budget_items_amount_nonneg check (amount >= 0);

create index if not exists idx_budget_items_trip
  on public.budget_items(trip_id, category, created_at);

alter table public.budget_items enable row level security;

-- 읽기 · 추가 · 수정: 가족 전원 (예산은 같이 짠다)
drop policy if exists "budget_items_select_auth" on public.budget_items;
create policy "budget_items_select_auth" on public.budget_items
  for select to authenticated using (true);

drop policy if exists "budget_items_insert_own" on public.budget_items;
create policy "budget_items_insert_own" on public.budget_items
  for insert to authenticated with check (auth.uid() = created_by);

drop policy if exists "budget_items_update_auth" on public.budget_items;
create policy "budget_items_update_auth" on public.budget_items
  for update to authenticated using (true) with check (true);

-- 삭제는 적은 본인만
drop policy if exists "budget_items_delete_own" on public.budget_items;
create policy "budget_items_delete_own" on public.budget_items
  for delete to authenticated using (auth.uid() = created_by);
