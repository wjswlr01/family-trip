-- =========================================================
-- 가족여행 앱 초기 스키마 + RLS + Storage 버킷
-- Supabase SQL Editor 에 통째로 붙여넣어 실행하거나
-- `supabase db push` 로 적용한다.
-- =========================================================

create extension if not exists "pgcrypto";

-- ---------- Enums ----------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'booking_type') then
    create type public.booking_type as enum ('rentcar','hotel','airbnb','tour');
  end if;
  if not exists (select 1 from pg_type where typname = 'place_category') then
    create type public.place_category as enum ('food','cafe','sight','etc');
  end if;
  if not exists (select 1 from pg_type where typname = 'travel_mode') then
    create type public.travel_mode as enum ('drive','transit','walk');
  end if;
end $$;

-- =========================================================
-- Tables
-- =========================================================

-- profiles: auth.users 1:1
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  nickname   text not null,
  avatar_url text,
  color      text not null default '#6366f1',
  created_at timestamptz not null default now()
);

-- trips: 가족 여행 (MVP 는 1건이지만 스키마는 여러 개 지원)
create table if not exists public.trips (
  id         uuid primary key default gen_random_uuid(),
  title      text not null,
  cover_url  text,
  start_date date not null,
  end_date   date not null,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

-- bookings: 렌트카/호텔/에어비앤비/투어
create table if not exists public.bookings (
  id           uuid primary key default gen_random_uuid(),
  trip_id      uuid not null references public.trips(id) on delete cascade,
  type         public.booking_type not null,
  title        text not null,
  start_at     timestamptz not null,
  end_at       timestamptz,
  ref_no       text,
  link_url     text,
  voucher_path text,
  created_by   uuid not null references public.profiles(id) on delete restrict,
  created_at   timestamptz not null default now()
);
create index if not exists idx_bookings_trip on public.bookings(trip_id);
-- 렌트카 기간 조회 최적화 (§3.4 자동 이동수단 결정)
create index if not exists idx_bookings_rentcar_span
  on public.bookings(trip_id, start_at, end_at)
  where type = 'rentcar';

-- places: 저장한 장소 (Google Places 참조)
create table if not exists public.places (
  id              uuid primary key default gen_random_uuid(),
  trip_id         uuid not null references public.trips(id) on delete cascade,
  google_place_id text not null,
  name            text not null,
  lat             double precision not null,
  lng             double precision not null,
  address         text,
  rating          numeric(2,1),
  photo_ref       text,
  category        public.place_category not null default 'etc',
  memo            text,
  created_by      uuid not null references public.profiles(id) on delete restrict,
  created_at      timestamptz not null default now(),
  unique (trip_id, google_place_id)
);
create index if not exists idx_places_trip on public.places(trip_id);

-- itinerary_items: Day + 시간 배치
create table if not exists public.itinerary_items (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips(id) on delete cascade,
  place_id   uuid not null references public.places(id) on delete cascade,
  day_no     int not null check (day_no >= 1),
  "time"     time not null,
  sort_hint  int not null default 0,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);
create index if not exists idx_itinerary_trip_day
  on public.itinerary_items(trip_id, day_no, "time", sort_hint);

-- route_segments: 인접 장소 쌍의 이동 정보 캐시
create table if not exists public.route_segments (
  id            uuid primary key default gen_random_uuid(),
  trip_id       uuid not null references public.trips(id) on delete cascade,
  day_no        int not null,
  from_item_id  uuid not null references public.itinerary_items(id) on delete cascade,
  to_item_id    uuid not null references public.itinerary_items(id) on delete cascade,
  mode          public.travel_mode not null,
  mode_override boolean not null default false,
  duration_sec  int not null,
  distance_m    int not null,
  polyline      text,
  computed_at   timestamptz not null default now(),
  unique (from_item_id, to_item_id)
);
create index if not exists idx_route_trip_day
  on public.route_segments(trip_id, day_no);

-- comments: 장소별 채팅형 코멘트
create table if not exists public.comments (
  id         uuid primary key default gen_random_uuid(),
  place_id   uuid not null references public.places(id) on delete cascade,
  author_id  uuid not null references public.profiles(id) on delete cascade,
  body       text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_comments_place
  on public.comments(place_id, created_at desc);

-- =========================================================
-- Row Level Security
-- 초대 코드로 가입한 인증 사용자 = 가족.
-- 즉 "authenticated" 이면 대부분의 컨텐츠에 full CRUD.
-- =========================================================

alter table public.profiles         enable row level security;
alter table public.trips            enable row level security;
alter table public.bookings         enable row level security;
alter table public.places           enable row level security;
alter table public.itinerary_items  enable row level security;
alter table public.route_segments   enable row level security;
alter table public.comments         enable row level security;

-- profiles: 전원 읽기, 본인 것만 update/delete.
--   INSERT 정책은 의도적으로 만들지 않는다 → RLS 로 anon/authenticated 클라이언트
--   INSERT 를 원천 차단. 프로필 생성은 오직 service_role 을 쓰는 /api/signup 만 가능.
--   (Supabase 대시보드의 "신규 가입 차단" 옵션은 signInWithPassword 까지 함께 막아
--    사용 불가. §README 참고. 대체 방어로 이 RLS + proxy 프로필 게이트 조합을 사용.)
drop policy if exists "profiles_select_all_auth" on public.profiles;
create policy "profiles_select_all_auth" on public.profiles
  for select to authenticated using (true);

-- 과거 버전에서 만들었던 insert 정책이 있으면 제거 (idempotent)
drop policy if exists "profiles_insert_own" on public.profiles;

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own" on public.profiles
  for delete to authenticated using (auth.uid() = id);

-- 컨텐츠 테이블: 인증 사용자 전체 CRUD
do $$
declare
  t text;
begin
  foreach t in array array['trips','bookings','places','itinerary_items','route_segments']
  loop
    execute format('drop policy if exists "%1$s_all_auth" on public.%1$s;', t);
    execute format(
      'create policy "%1$s_all_auth" on public.%1$s
         for all to authenticated
         using (true) with check (true);', t);
  end loop;
end $$;

-- comments: 읽기/쓰기는 전원, 수정·삭제는 작성자 본인만
drop policy if exists "comments_select_auth" on public.comments;
create policy "comments_select_auth" on public.comments
  for select to authenticated using (true);

drop policy if exists "comments_insert_own" on public.comments;
create policy "comments_insert_own" on public.comments
  for insert to authenticated with check (auth.uid() = author_id);

drop policy if exists "comments_update_own" on public.comments;
create policy "comments_update_own" on public.comments
  for update to authenticated using (auth.uid() = author_id) with check (auth.uid() = author_id);

drop policy if exists "comments_delete_own" on public.comments;
create policy "comments_delete_own" on public.comments
  for delete to authenticated using (auth.uid() = author_id);

-- =========================================================
-- Storage buckets
--   avatars, covers : public read (가족앱이라 공개 URL 편의성 우선)
--   vouchers        : private (예약번호·개인정보 가능성)
-- =========================================================

insert into storage.buckets (id, name, public)
values
  ('avatars',  'avatars',  true),
  ('covers',   'covers',   true),
  ('vouchers', 'vouchers', false)
on conflict (id) do nothing;

-- 공개 버킷 (avatars, covers)
drop policy if exists "storage_public_read" on storage.objects;
create policy "storage_public_read" on storage.objects
  for select
  using (bucket_id in ('avatars','covers'));

drop policy if exists "storage_public_insert" on storage.objects;
create policy "storage_public_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id in ('avatars','covers'));

drop policy if exists "storage_public_update_own" on storage.objects;
create policy "storage_public_update_own" on storage.objects
  for update to authenticated
  using (bucket_id in ('avatars','covers') and auth.uid() = owner)
  with check (bucket_id in ('avatars','covers') and auth.uid() = owner);

drop policy if exists "storage_public_delete_own" on storage.objects;
create policy "storage_public_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id in ('avatars','covers') and auth.uid() = owner);

-- 비공개 버킷 (vouchers)
drop policy if exists "storage_vouchers_select_auth" on storage.objects;
create policy "storage_vouchers_select_auth" on storage.objects
  for select to authenticated
  using (bucket_id = 'vouchers');

drop policy if exists "storage_vouchers_insert_auth" on storage.objects;
create policy "storage_vouchers_insert_auth" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'vouchers');

drop policy if exists "storage_vouchers_update_own" on storage.objects;
create policy "storage_vouchers_update_own" on storage.objects
  for update to authenticated
  using (bucket_id = 'vouchers' and auth.uid() = owner)
  with check (bucket_id = 'vouchers' and auth.uid() = owner);

drop policy if exists "storage_vouchers_delete_own" on storage.objects;
create policy "storage_vouchers_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'vouchers' and auth.uid() = owner);
