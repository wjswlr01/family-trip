import 'server-only';
import { NextResponse } from 'next/server';
import { DriveNotConfiguredError } from '@/lib/drive/env';
import { appOrigin, authorizeUrl, OAUTH_STATE_COOKIE, redirectUriFor } from '@/lib/drive/oauth';

export const runtime = 'nodejs';

/**
 * 소유자 1회 승인 시작 — 구글 동의 화면으로 보낸다.
 * state 를 httpOnly 쿠키에 묶어 두고 callback 에서 대조한다 (CSRF 방지).
 */
export async function GET(req: Request) {
  const origin = appOrigin(req);
  const state = crypto.randomUUID();

  let target: string;
  try {
    target = authorizeUrl(redirectUriFor(origin), state);
  } catch (e) {
    if (e instanceof DriveNotConfiguredError) {
      return NextResponse.redirect(new URL('/admin/drive-connect?error=not_configured', origin));
    }
    throw e;
  }

  const res = NextResponse.redirect(target);
  res.headers.set('Cache-Control', 'no-store');
  res.cookies.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    secure: origin.startsWith('https://'),
    sameSite: 'lax',
    path: '/api/admin/drive-connect',
    maxAge: 600,
  });
  return res;
}
