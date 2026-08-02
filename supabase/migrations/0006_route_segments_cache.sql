-- =========================================================
-- Phase 4 — route_segments 캐시 보강
--
-- 0001 의 route_segments 는 결과(duration/distance/polyline)만 담고 있어서
-- "무엇으로부터 계산된 값인지" 를 알 수 없다. 그래서 장소·시간·수단이 바뀌었는지
-- 판별하지 못하고 매번 Routes API 를 다시 부르거나, 반대로 낡은 값을 계속
-- 보여주게 된다.
--
-- input_key 는 계산 입력의 서명이다:
--   "{from_place_id}|{to_place_id}|{출발 벽시계}|{mode}"
-- 앱이 현재 입력으로 만든 서명과 저장된 서명이 같으면 캐시 적중 → API 호출 없음.
--
-- 멱등: add column if not exists.
-- =========================================================

alter table public.route_segments
  add column if not exists input_key text;

-- 사용자가 수단을 토글한 직후에는 아직 계산 전이다. 그 override 를 잃지 않으려면
-- 결과 컬럼이 비어 있는 행을 저장할 수 있어야 한다.
alter table public.route_segments alter column duration_sec drop not null;
alter table public.route_segments alter column distance_m   drop not null;

-- TRANSIT 결과에 포함된 교통수단 목록. [{"vehicle":"FERRY","name":"F1"}, ...]
-- 맨리 ↔ 시내 페리 구간을 아이콘·라벨로 구분 표시하는 데 쓴다 (SPEC §Phase4 C).
alter table public.route_segments
  add column if not exists transit_lines jsonb;
