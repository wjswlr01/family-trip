-- 장소 상세 화면 확장 — 요약 · 연락처 · 편의정보 · 구글 리뷰.
--
-- details_version 은 "이 장소에 어떤 필드 집합까지 채워 넣었는가" 다.
-- FieldMask 를 늘릴 때마다 코드의 DETAILS_VERSION 을 올리면, 이미 저장된 장소도
-- 상세 화면에 처음 들어갈 때 딱 한 번 재동기화된다 (매번 호출하지 않는다).
-- 기존 행은 default 0 으로 채워지므로 0008 로 동기화된 장소도 한 번 더 받아온다.
alter table public.places add column if not exists details_version       int not null default 0;

-- Place Details 확장 필드. 요금 티어가 올라가는 값들이라 상세 진입 시 1회만 받아온다.
alter table public.places add column if not exists editorial_summary     text;   -- 구글 제공 한 줄 요약
alter table public.places add column if not exists phone                 text;   -- nationalPhoneNumber
alter table public.places add column if not exists website_uri           text;
alter table public.places add column if not exists price_level           text;   -- PRICE_LEVEL_* enum 원문
alter table public.places add column if not exists current_opening_hours jsonb;  -- 공휴일 등 예외가 반영된 7일치
alter table public.places add column if not exists amenities             jsonb;  -- true 인 항목만 담긴 객체
alter table public.places add column if not exists reviews               jsonb;  -- 최대 5개
