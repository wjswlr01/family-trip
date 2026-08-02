-- =========================================================
-- trips.member_count — 실제 여행 인원
--
-- 앱 가입자 수(profiles 행 수)와 실제 여행 인원은 다를 수 있다.
-- (예: 앱을 안 쓰는 가족, 유아 동반). 나중에 예산 기능에서
-- 1인당 금액을 계산할 때 이 값을 기준으로 쓴다.
--
-- 멱등: add column if not exists + 조건부 update.
-- =========================================================

alter table public.trips
  add column if not exists member_count int not null default 6;

alter table public.trips
  drop constraint if exists trips_member_count_positive;
alter table public.trips
  add constraint trips_member_count_positive check (member_count > 0);

-- 시드 값(6)은 컬럼 default 가 처리한다: add column 시점에 기존 trips 행 전체가
-- 6 으로 채워지고, 이후 앱에서 바꾼 값은 재실행해도 건드리지 않는다
-- (add column if not exists 가 두 번째부터 no-op 이므로).
