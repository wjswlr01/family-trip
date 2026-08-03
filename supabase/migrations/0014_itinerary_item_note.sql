-- 장소별 메모 — "그날 그 장소에서 어떻게 즐길지".
-- places.memo 가 아니라 itinerary_items 에 붙인다: 같은 장소를 다른 날에 또 넣으면
-- 그날의 계획이 다르므로 메모도 달라야 한다.
alter table public.itinerary_items
  add column if not exists note text;

-- RLS 는 0001 의 itinerary_items_all_auth 가 테이블 전체(for all)를 덮으므로 추가 정책이 없다.
