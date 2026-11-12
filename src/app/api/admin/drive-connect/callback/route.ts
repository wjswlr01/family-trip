import 'server-only';
import { cookies } from 'next/headers';
import { DRIVE_SCOPE } from '@/lib/drive/client';
import { appOrigin, exchangeCode, OAUTH_STATE_COOKIE, redirectUriFor } from '@/lib/drive/oauth';

export const runtime = 'nodejs';

/**
 * 소유자 1회 승인 완료 — code 를 refresh token 으로 바꿔 **이 응답에서 한 번만** 보여 준다.
 *
 * 토큰은 DB 에도 로그에도 남기지 않는다. 소유자가 복사해 .env.local 과 Vercel 의
 * GOOGLE_DRIVE_REFRESH_TOKEN 에 직접 넣는다. 새로고침하면 code 가 이미 쓰여서 다시
 * 나오지 않는다 — 잃어버렸으면 /admin/drive-connect 에서 다시 승인하면 된다.
 *
 * 화면 하나짜리라 앱 레이아웃(하단 탭) 없이 HTML 을 바로 돌려준다.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const cookieStore = await cookies();
  const expected = cookieStore.get(OAUTH_STATE_COOKIE)?.value;
  cookieStore.delete({ name: OAUTH_STATE_COOKIE, path: '/api/admin/drive-connect' });

  const denied = url.searchParams.get('error');
  if (denied) return page('승인이 취소됐어요', `<p>구글이 돌려준 사유: <code>${escapeHtml(denied)}</code></p>${retryLink}`);

  const state = url.searchParams.get('state');
  const code = url.searchParams.get('code');
  if (!expected || !state || state !== expected || !code) {
    return page(
      '요청을 확인할 수 없어요',
      `<p>승인 요청이 만료됐거나 다른 창에서 시작됐어요. 처음부터 다시 진행해 주세요.</p>${retryLink}`,
    );
  }

  let result: Awaited<ReturnType<typeof exchangeCode>>;
  try {
    result = await exchangeCode(code, redirectUriFor(appOrigin(req)));
  } catch (e) {
    return page(
      '토큰 교환에 실패했어요',
      `<p><code>${escapeHtml(e instanceof Error ? e.message : String(e))}</code></p>
       <p>리디렉션 URI 가 GCP 콘솔에 등록된 값과 정확히 같은지 확인하세요 (README).</p>${retryLink}`,
    );
  }

  if (!result.scope.split(' ').includes(DRIVE_SCOPE)) {
    return page(
      '드라이브 권한이 빠졌어요',
      `<p>동의 화면에서 드라이브 항목의 체크를 해제하면 이렇게 됩니다. 다시 승인하면서 체크해 주세요.</p>${retryLink}`,
    );
  }

  if (!result.refreshToken) {
    return page(
      'refresh token 이 오지 않았어요',
      `<p>이 계정이 이미 승인돼 있으면 구글이 refresh token 을 다시 주지 않을 때가 있어요.
       <a href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer">구글 계정 → 서드파티 액세스</a>
       에서 이 앱의 액세스를 삭제한 뒤 다시 승인해 주세요.</p>${retryLink}`,
    );
  }

  const line = `GOOGLE_DRIVE_REFRESH_TOKEN=${result.refreshToken}`;
  return page(
    '드라이브 연결 완료',
    `<p>아래 한 줄을 <b>.env.local</b> 과 <b>Vercel 환경 변수</b>에 넣고 서버를 다시 시작(재배포)하세요.
     <b>이 화면은 다시 볼 수 없습니다.</b> 토큰은 소유자 드라이브 권한이니 다른 곳에 붙여 넣지 마세요.</p>
     <pre id="t">${escapeHtml(line)}</pre>
     <button type="button" onclick="navigator.clipboard.writeText(document.getElementById('t').textContent).then(()=>{this.textContent='복사했어요'})">복사</button>
     <p class="muted">권한 범위: drive.file — 이 앱이 만든 폴더·파일만 접근합니다.</p>`,
  );
}

const retryLink = '<p><a href="/admin/drive-connect">다시 시도</a></p>';

function page(title: string, body: string): Response {
  const html = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${escapeHtml(title)}</title>
<style>
  body{margin:0;background:#F7F7F7;color:#222;font:16px/1.6 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",sans-serif}
  main{max-width:480px;margin:0 auto;padding:32px 24px}
  h1{font-size:22px;margin:0 0 12px}
  pre{white-space:pre-wrap;word-break:break-all;background:#fff;border:1px solid #EBEBEB;border-radius:12px;padding:14px;font-size:13px}
  button{height:48px;width:100%;border:0;border-radius:10px;background:#378ADD;color:#fff;font-size:16px;font-weight:600}
  a{color:#378ADD} .muted{color:#717171;font-size:14px} code{word-break:break-all}
</style></head>
<body><main><h1>${escapeHtml(title)}</h1>${body}</main></body></html>`;
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Robots-Tag': 'noindex',
    },
  });
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
