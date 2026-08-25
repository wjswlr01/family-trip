-- =========================================================
-- 예산 회계 — 각출(수입) · 지출(실제) · 공동 자금 잔고
--
-- 기존 budget_items(계획) 는 건드리지 않는다. 계획과 실제는 분리된 개념이라
-- 한 테이블에 섞으면 "이 카테고리 예산이 얼마 남았는지" 를 물었을 때
-- 계획인지 실제인지 매번 골라 봐야 한다.
--
--  1) contributions — 누가 언제 얼마를 냈는지 (공동 자금 입금 내역)
--  2) expenses      — 실제 결제 내역. 공동 자금이 아니면 from_pool=false.
--
-- 통화 혼합은 기존 money.ts 규칙을 그대로 따른다 (AUD 로 합계, 원화 우선 표기).
--
-- 멱등: create if not exists / drop policy if exists.
-- =========================================================

-- ---------- 1) contributions ----------
create table if not exists public.contributions (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips(id) on delete cascade,
  -- 누가 낸 돈인지. 프로필이 지워져도 회계 이력은 남긴다 (금액 합계가 어긋난다).
  profile_id uuid not null references public.profiles(id) on delete restrict,
  amount     numeric(12, 2) not null,
  currency   text not null default 'AUD',
  paid_at    date not null,
  memo       text,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

alter table public.contributions drop constraint if exists contributions_currency_allowed;
alter table public.contributions
  add constraint contributions_currency_allowed check (currency in ('AUD', 'KRW'));

alter table public.contributions drop constraint if exists contributions_amount_positive;
alter table public.contributions
  add constraint contributions_amount_positive check (amount > 0);

create index if not exists idx_contributions_trip
  on public.contributions(trip_id, paid_at desc, created_at desc);
create index if not exists idx_contributions_profile
  on public.contributions(trip_id, profile_id);

alter table public.contributions enable row level security;

drop policy if exists "contributions_select_auth" on public.contributions;
create policy "contributions_select_auth" on public.contributions
  for select to authenticated using (true);

drop policy if exists "contributions_insert_own" on public.contributions;
create policy "contributions_insert_own" on public.contributions
  for insert to authenticated with check (auth.uid() = created_by);

-- 오타 수정을 위해 가족 전원이 고칠 수 있다. (예산 화면과 동일한 규칙)
drop policy if exists "contributions_update_auth" on public.contributions;
create policy "contributions_update_auth" on public.contributions
  for update to authenticated using (true) with check (true);

drop policy if exists "contributions_delete_own" on public.contributions;
create policy "contributions_delete_own" on public.contributions
  for delete to authenticated using (auth.uid() = created_by);

-- ---------- 2) expenses ----------
create table if not exists public.expenses (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips(id) on delete cascade,
  amount     numeric(12, 2) not null,
  currency   text not null default 'AUD',
  spent_at   date not null,
  title      text not null,
  -- budget_items 와 동일한 enum. 계획 vs 실제 비교가 카테고리 축으로 이뤄진다.
  category   public.budget_category not null,
  -- 특정 일차에 귀속되면 지정. 여행 준비 기간의 예약금·항공권은 null.
  day_no     int,
  -- 누가 카드를 긁었는지. 공동 자금(현금 지갑)에서 나갔으면 null 로 둔다.
  paid_by    uuid references public.profiles(id) on delete set null,
  -- true = 공동 자금에서 나감 (잔고 차감).
  -- false = 개인 카드 등 공동 자금이 아닌 결제 (정산 필요, 잔고에서 빼지 않는다).
  from_pool  boolean not null default true,
  memo       text,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

alter table public.expenses drop constraint if exists expenses_currency_allowed;
alter table public.expenses
  add constraint expenses_currency_allowed check (currency in ('AUD', 'KRW'));

alter table public.expenses drop constraint if exists expenses_amount_positive;
alter table public.expenses
  add constraint expenses_amount_positive check (amount > 0);

-- "개인 카드로 그었지만 공동 자금 처리" 는 없다. 정산이 필요한 건만 from_pool=false.
alter table public.expenses drop constraint if exists expenses_from_pool_needs_payer;
alter table public.expenses
  add constraint expenses_from_pool_needs_payer check (from_pool = true or paid_by is not null);

create index if not exists idx_expenses_trip
  on public.expenses(trip_id, spent_at desc, created_at desc);
create index if not exists idx_expenses_category
  on public.expenses(trip_id, category);
create index if not exists idx_expenses_paid_by
  on public.expenses(trip_id, paid_by) where paid_by is not null;

alter table public.expenses enable row level security;

drop policy if exists "expenses_select_auth" on public.expenses;
create policy "expenses_select_auth" on public.expenses
  for select to authenticated using (true);

drop policy if exists "expenses_insert_own" on public.expenses;
create policy "expenses_insert_own" on public.expenses
  for insert to authenticated with check (auth.uid() = created_by);

drop policy if exists "expenses_update_auth" on public.expenses;
create policy "expenses_update_auth" on public.expenses
  for update to authenticated using (true) with check (true);

drop policy if exists "expenses_delete_own" on public.expenses;
create policy "expenses_delete_own" on public.expenses
  for delete to authenticated using (auth.uid() = created_by);
