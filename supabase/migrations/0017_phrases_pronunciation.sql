-- =========================================================
-- phrases.pronunciation — 영어 문장의 한글 발음 표기
--
-- 부모님이 매장 직원에게 화면을 보여 주는 것에 더해 "직접 읽고 싶어" 하실 때
-- 발음을 함께 보여 준다. 시드 10개는 사람이 확인한 값을 여기서 심는다 —
-- 현지에서 데이터가 안 터져도 즐겨찾기는 발음까지 그대로 뜬다.
--
-- 새로 추가되는 문장의 발음은 앱에서 LLM(Claude Haiku)에 맡겨 채운다.
-- 그 값은 서버 라우트에서 채워 넣으므로 스키마 상 nullable.
--
-- 멱등: add column if not exists.
-- =========================================================

alter table public.phrases
  add column if not exists pronunciation text;

-- 시드 10개 발음. 새 시드가 있을 때만 채운다 (이미 있는 값은 덮지 않는다).
update public.phrases set pronunciation = case source_text
  when '이거 얼마예요?'            then '하우 머치 이즈 디스?'
  when '화장실 어디예요?'          then '웨얼 이즈 더 토일렛?'
  when '카드로 계산할 수 있나요?'  then '캔 아이 페이 바이 카드?'
  when '영어를 잘 못합니다'        then '아이 돈트 스피크 잉글리시 베리 웰.'
  when '이거 하나 주세요'          then '아일 테이크 원 오브 디즈, 플리즈.'
  when '포장해 주세요'             then '투 고, 플리즈.'
  when '사진 찍어주실 수 있나요?'  then '쿠드 유 테이크 어 포토 오브 어스?'
  when '여기까지 어떻게 가나요?'   then '하우 두 아이 겟 투 디스 플레이스?'
  when '매운가요?'                 then '이즈 디스 스파이시?'
  when '도와주세요'                then '플리즈 헬프 미.'
end
where is_default = true
  and pronunciation is null
  and source_text in (
    '이거 얼마예요?','화장실 어디예요?','카드로 계산할 수 있나요?',
    '영어를 잘 못합니다','이거 하나 주세요','포장해 주세요',
    '사진 찍어주실 수 있나요?','여기까지 어떻게 가나요?','매운가요?','도와주세요'
  );
