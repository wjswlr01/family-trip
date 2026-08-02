-- =========================================================
-- profiles INSERT 잠금
--   배경: Supabase 대시보드의 "신규 가입 차단" 옵션은 signInWithPassword 까지
--         함께 거부(422) 하므로 사용할 수 없다. 대체 방어로 profiles 테이블의
--         RLS INSERT 정책을 완전히 제거하여 anon/authenticated 클라이언트가
--         profiles 행을 만들 수 없게 한다.
--   결과: 초대 코드 없이 client 에서 supabase.auth.signUp() 이 성공하더라도
--         profiles 행을 만들지 못하며, proxy 라우트 가드가 이 사용자를
--         감지해 로그아웃 후 /login 으로 돌려보낸다.
--   프로필 생성 경로: /api/signup → service_role admin 클라이언트 → INSERT
--         (service_role 은 RLS 를 우회하므로 정책이 없어도 삽입 가능)
-- =========================================================

drop policy if exists "profiles_insert_own" on public.profiles;
