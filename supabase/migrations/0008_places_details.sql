-- 장소 상세 화면용 컬럼 (사진 캐러셀 · 영업시간).
--
-- photo_refs 는 "places/{id}/photos/{ref}" 문자열 배열이고 photo_ref (단일) 는
-- 카드·마커가 계속 쓰므로 남겨 둔다. photo_refs[0] 과 같은 값이다.
--
-- details_synced_at 은 "Place Details 를 이 스키마로 이미 한 번 조회했다" 는 표시다.
-- 영업시간이 없는 장소(공원 등)도 있어서 opening_hours is null 만으로는 조회 여부를
-- 구분할 수 없다. 이 값이 없을 때만 상세 진입 시 1회 조회한다 (use-place-details.ts).
alter table public.places add column if not exists photo_refs        jsonb;
alter table public.places add column if not exists opening_hours     jsonb;
alter table public.places add column if not exists user_rating_count int;
alter table public.places add column if not exists details_synced_at timestamptz;
