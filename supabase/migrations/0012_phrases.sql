-- =========================================================
-- Phase 7 — 즐겨찾기 문장 (phrases)
--
-- 부모님이 가장 많이 쓸 화면이다. 현지에서 데이터가 안 터져도(블루마운틴 등)
-- 눌러서 바로 보여줄 수 있어야 하므로 번역문을 미리 저장해 둔다 — 시드 10개는
-- Translation API 를 호출하지 않고도 동작한다.
--
-- 멱등: create if not exists / drop policy if exists / 시드는 source_text 중복 시 skip.
-- =========================================================

create table if not exists public.phrases (
  id              uuid primary key default gen_random_uuid(),
  trip_id         uuid not null references public.trips(id) on delete cascade,
  source_text     text not null,
  translated_text text not null,
  sort_order      int not null default 0,
  -- 기본 제공 문장. 마이그레이션이 다시 심을 수 있어서 지우지 않고 숨긴다.
  is_default      boolean not null default false,
  -- SPEC §8.7 목록에는 없지만, "삭제 대신 숨김" 을 하려면 필요하다.
  hidden          boolean not null default false,
  -- 시드 문장은 만든 사람이 없다.
  created_by      uuid references public.profiles(id) on delete set null,
  created_at      timestamptz not null default now()
);

create index if not exists idx_phrases_trip
  on public.phrases(trip_id, sort_order, created_at);

alter table public.phrases enable row level security;

-- 읽기: 가족 전원
drop policy if exists "phrases_select_auth" on public.phrases;
create policy "phrases_select_auth" on public.phrases
  for select to authenticated using (true);

-- 추가: 본인 이름으로만 (created_by 위조 방지)
drop policy if exists "phrases_insert_own" on public.phrases;
create policy "phrases_insert_own" on public.phrases
  for insert to authenticated with check (auth.uid() = created_by);

-- 수정: 가족 전원. 숨김·순서는 누가 눌러도 돼야 한다.
drop policy if exists "phrases_update_auth" on public.phrases;
create policy "phrases_update_auth" on public.phrases
  for update to authenticated using (true) with check (true);

-- 삭제: 본인이 추가한 문장만. 기본 문장(created_by is null)은 숨김만 가능.
drop policy if exists "phrases_delete_own" on public.phrases;
create policy "phrases_delete_own" on public.phrases
  for delete to authenticated using (auth.uid() = created_by);

-- ---------- 시드 10개 ----------
-- 번역문은 사람이 확인한 문장이다. API 로 다시 뽑지 말 것 — 매장 직원에게
-- 화면을 보여 주는 용도라 자연스러움이 정확도보다 중요하다.
do $$
declare
  v_trip_id uuid;
begin
  select id into v_trip_id from public.trips order by start_date limit 1;
  if v_trip_id is null then
    return;
  end if;

  insert into public.phrases (trip_id, source_text, translated_text, sort_order, is_default)
  select v_trip_id, s.src, s.dst, s.ord, true
    from (values
      ('이거 얼마예요?',            'How much is this?',                    0),
      ('화장실 어디예요?',          'Where is the toilet?',                 1),
      ('카드로 계산할 수 있나요?',  'Can I pay by card?',                   2),
      ('영어를 잘 못합니다',        'I don''t speak English very well.',    3),
      ('이거 하나 주세요',          'I''ll take one of these, please.',     4),
      ('포장해 주세요',             'To go, please.',                       5),
      ('사진 찍어주실 수 있나요?',  'Could you take a photo of us?',        6),
      ('여기까지 어떻게 가나요?',   'How do I get to this place?',          7),
      ('매운가요?',                 'Is this spicy?',                       8),
      ('도와주세요',                'Please help me.',                      9)
    ) as s(src, dst, ord)
   where not exists (
     select 1 from public.phrases p
      where p.trip_id = v_trip_id and p.source_text = s.src
   );
end $$;
