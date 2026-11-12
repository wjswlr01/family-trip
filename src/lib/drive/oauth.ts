import 'server-only';
import { DRIVE_SCOPE } from './client';
import { requireGoogleOAuthClient } from './env';

/**
 * 소유자 1회 승인 (/admin/drive-connect).
 *
 * access_type=offline + prompt=consent 를 둘 다 줘야 refresh token 이 매번 나온다.
 * prompt 를 빼면 이미 승인한 계정은 두 번째부터 refresh token 없이 돌아온다.
 */

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';

export const OAUTH_STATE_COOKIE = 'drive_oauth_state';
export const CALLBACK_PATH = '/api/admin/drive-connect/callback';

/** GCP 콘솔의 "승인된 리디렉션 URI" 와 글자 하나까지 같아야 한다 (README). */
export function redirectUriFor(origin: string): string {
  return `${origin}${CALLBACK_PATH}`;
}

export function authorizeUrl(redirectUri: string, state: string): string {
  const { clientId } = requireGoogleOAuthClient();
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: DRIVE_SCOPE,
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'false',
    state,
  });
  return `${AUTH_URL}?${params}`;
}

export async function exchangeCode(
  code: string,
  redirectUri: string,
): Promise<{ refreshToken: string | null; scope: string }> {
  const { clientId, clientSecret } = requireGoogleOAuthClient();
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      client_id: clientId,
      client_secret: clientSecret,
    }),
  });
  const body = (await res.json().catch(() => ({}))) as {
    refresh_token?: string;
    scope?: string;
    error?: string;
    error_description?: string;
  };
  if (!res.ok) {
    throw new Error(body.error_description ?? body.error ?? `token exchange failed: ${res.status}`);
  }
  return { refreshToken: body.refresh_token ?? null, scope: body.scope ?? '' };
}

/**
 * 요청이 들어온 앱 주소. Vercel 뒤에서는 x-forwarded-* 가 실제 주소다.
 * 리디렉션 URI 와 업로드 세션 Origin 이 모두 여기서 나온다.
 */
export function appOrigin(req: Request): string {
  const h = req.headers;
  const host = h.get('x-forwarded-host') ?? h.get('host');
  if (!host) return new URL(req.url).origin;
  const proto = h.get('x-forwarded-proto') ?? new URL(req.url).protocol.replace(':', '');
  return `${proto}://${host}`;
}
