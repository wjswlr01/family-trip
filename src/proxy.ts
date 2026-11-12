import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

const PUBLIC_PATHS = ['/login', '/signup'];
const PUBLIC_API_PREFIXES = ['/api/signup'];
// 로그인 여부와 무관하게 누구나 여는 문서. PUBLIC_PATHS 와 달리 로그인한 사용자를
// 홈으로 돌려보내지 않고 프로필 게이트도 거치지 않는다.
// /privacy — 구글 OAuth 동의 화면에 등록하는 개인정보처리방침 (외부에서 열려야 한다).
const OPEN_PATHS = ['/privacy'];

export async function proxy(request: NextRequest) {
  const { response, user, supabase } = await updateSession(request);
  const { pathname } = request.nextUrl;

  if (OPEN_PATHS.includes(pathname)) return response;

  const isPublicPage = PUBLIC_PATHS.includes(pathname);
  const isPublicApi = PUBLIC_API_PREFIXES.some((p) => pathname.startsWith(p));

  // 미인증 사용자는 공개 경로 외 접근 시 로그인으로 리다이렉트
  if (!user && !isPublicPage && !isPublicApi) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    if (pathname !== '/') url.searchParams.set('next', pathname);
    return NextResponse.redirect(url);
  }

  // 인증된 사용자가 login/signup 접근 시 홈으로
  if (user && isPublicPage) {
    const url = request.nextUrl.clone();
    url.pathname = '/home';
    return NextResponse.redirect(url);
  }

  // 인증됐지만 profiles 행이 없는 경우 = 우리 /api/signup 을 거치지 않은 계정.
  // (Supabase 대시보드 신규가입 차단은 signInWithPassword 도 함께 막으므로 사용 불가 →
  //  대체 방어: profiles INSERT RLS 를 service_role 전용으로 두고 여기서 게이트.)
  if (user && !isPublicPage && !isPublicApi) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', user.id)
      .maybeSingle();

    if (!profile) {
      // Supabase 측 세션 무효화 (best-effort). 브라우저 쿠키는 아래에서 명시 삭제.
      await supabase.auth.signOut().catch(() => {});
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.search = '';
      url.searchParams.set('reason', 'no_profile');
      const redirect = NextResponse.redirect(url);
      for (const c of request.cookies.getAll()) {
        if (c.name.startsWith('sb-')) redirect.cookies.delete(c.name);
      }
      return redirect;
    }
  }

  return response;
}

export const config = {
  matcher: [
    // Next 내부 자산과 이미지 파일 제외
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
