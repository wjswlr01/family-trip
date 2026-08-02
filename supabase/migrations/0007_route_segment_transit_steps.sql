-- 대중교통 탑승 안내 (승·하차 정류장 / 시각 / 방면 / 정차 수 / 도보 구간).
--
-- 이 값은 이미 받아 오던 computeRoutes 응답 안에 들어 있다 — 필드마스크만 넓혔고
-- API 호출 횟수는 그대로다. 다만 이 컬럼이 생기기 전에 캐시된 transit 구간에는
-- 값이 없어서, mode='transit' 이면서 transit_steps 가 null 인 행은 클라이언트가
-- 캐시 미스로 보고 한 번만 다시 계산한다 (use-day-routes.ts).
alter table public.route_segments add column if not exists transit_steps jsonb;
