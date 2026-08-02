-- =========================================================
-- booking_type enum 에 'flight'(항공) 추가.
--
-- 왜 별도 파일인가:
--   Postgres 는 ALTER TYPE ... ADD VALUE 로 추가한 enum 값을
--   같은 트랜잭션 안에서 사용할 수 없다("unsafe use of new value").
--   시드(0004)가 'flight' 행을 넣으므로 enum 추가는 반드시 먼저,
--   별도 트랜잭션에서 커밋되어야 한다.
--   → 0003 을 적용한 뒤 0004 를 적용할 것.
-- =========================================================

alter type public.booking_type add value if not exists 'flight' before 'rentcar';
