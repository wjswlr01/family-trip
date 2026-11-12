-- 만료된 photo name 자가 복구 (/api/places/photo).
--
-- Places (New) 의 photo name 은 캐시가 금지돼 있고 며칠 지나면 만료된다 (media 요청이
-- 400 INVALID_ARGUMENT). photo_ref / photo_refs 에 저장해 둔 이름이 만료되면 프록시가
-- Place Details(photos 만) 를 다시 조회해 두 컬럼을 새 이름으로 갈아 끼운다.
--
-- photos_refreshed_at 은 그 마지막 갱신 시각이다. 같은 장소를 짧은 시간 안에 다시
-- 조회하지 않도록 프록시가 이 값으로 쿨다운을 건다 (photo-refresh.ts). 한 번도
-- 갱신하지 않은 장소는 null.
alter table public.places add column if not exists photos_refreshed_at timestamptz;
