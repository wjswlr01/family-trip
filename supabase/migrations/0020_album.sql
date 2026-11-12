-- =========================================================
-- 앨범 — album_photos + album_folders
--
-- 사진 원본은 소유자 구글 드라이브에 있다 (서버가 소유자 권한으로 업로드 세션을 만들고
-- 브라우저가 직접 올린다). 여기에는 "어느 Day 에 누가 올렸는가" 와 드라이브 file id 만
-- 둔다. 썸네일·원본은 /api/album/thumb · /api/album/download 가 드라이브에서 대신 받는다.
--
-- 0019 는 fix-photo-expiry 브랜치(places.photos_refreshed_at) 가 쓴다. 두 브랜치가 함께
-- 배포되므로 번호가 겹치지 않게 0020 으로 둔다. 서로 독립이라 실행 순서는 상관없다.
--
-- 멱등: create if not exists / drop policy if exists.
-- =========================================================

create table if not exists public.album_photos (
  id            uuid primary key default gen_random_uuid(),
  trip_id       uuid not null references public.trips(id) on delete cascade,
  day_no        int  not null check (day_no >= 0),
  drive_file_id text not null unique,
  file_name     text not null,
  mime_type     text not null,
  size_bytes    bigint not null check (size_bytes >= 0),
  uploaded_by   uuid not null references public.profiles(id) on delete restrict,
  created_at    timestamptz not null default now()
);

-- 앨범 화면: 여행 전체를 최신순으로 받아 Day 별로 나누고 개수를 센다.
create index if not exists idx_album_photos_trip_created
  on public.album_photos(trip_id, created_at desc);

alter table public.album_photos enable row level security;

-- 읽기·추가: 가족 전원. 추가는 본인 이름으로만.
drop policy if exists "album_photos_select_auth" on public.album_photos;
create policy "album_photos_select_auth" on public.album_photos
  for select to authenticated using (true);

drop policy if exists "album_photos_insert_own" on public.album_photos;
create policy "album_photos_insert_own" on public.album_photos
  for insert to authenticated with check (auth.uid() = uploaded_by);

-- 삭제: 본인이 올린 사진만. 수정은 없다 (Day 를 옮기려면 지우고 다시 올린다).
drop policy if exists "album_photos_delete_own" on public.album_photos;
create policy "album_photos_delete_own" on public.album_photos
  for delete to authenticated using (auth.uid() = uploaded_by);

-- ---------- 드라이브 폴더 ----------
-- "시드니 가족여행/Day 0 (12.23)" … 를 한 번 만들고 id 를 재사용한다.
-- day_no 가 null 인 행이 여행 루트 폴더다.
create table if not exists public.album_folders (
  trip_id         uuid not null references public.trips(id) on delete cascade,
  day_no          int check (day_no >= 0),
  drive_folder_id text not null,
  created_at      timestamptz not null default now()
);

-- 동시에 여러 장을 올려도 같은 폴더가 두 번 등록되지 않게. 늦게 온 쪽은 insert 가
-- 실패하고, 자기가 만든 드라이브 폴더를 휴지통에 넣은 뒤 먼저 온 쪽 id 를 쓴다.
create unique index if not exists uq_album_folders_root
  on public.album_folders(trip_id) where day_no is null;
create unique index if not exists uq_album_folders_day
  on public.album_folders(trip_id, day_no) where day_no is not null;

alter table public.album_folders enable row level security;

-- 읽기만 가족 전원. 쓰기는 서버(service_role) 전용 — 정책을 두지 않는다.
drop policy if exists "album_folders_select_auth" on public.album_folders;
create policy "album_folders_select_auth" on public.album_folders
  for select to authenticated using (true);
