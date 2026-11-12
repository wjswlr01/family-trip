import 'server-only';

// 구글 드라이브 연동용 환경 변수 — 전부 서버 전용.
//
// src/lib/env.ts 와 같은 규칙: 반드시 `process.env.XXX` 리터럴로 읽는다
// (동적 접근은 Next 의 정적 치환 대상이 아니다). 앱 부팅에는 필요 없으므로
// 사용 시점에 확인한다. 값이 없으면 앨범만 "연결 안 됨" 으로 멈추고 나머지 앱은 돈다.
//
// 발급 절차는 README 의 "Google Drive (앨범)" 참고.

export function requireGoogleOAuthClient(): { clientId: string; clientSecret: string } {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  const missing = [
    !clientId?.trim() && 'GOOGLE_OAUTH_CLIENT_ID',
    !clientSecret?.trim() && 'GOOGLE_OAUTH_CLIENT_SECRET',
  ].filter(Boolean);
  if (missing.length > 0) {
    throw new DriveNotConfiguredError(missing.join(', '));
  }
  return { clientId: clientId!, clientSecret: clientSecret! };
}

/** 소유자가 /admin/drive-connect 에서 한 번 승인해 받은 refresh token. */
export function requireDriveRefreshToken(): string {
  const v = process.env.GOOGLE_DRIVE_REFRESH_TOKEN;
  if (!v || v.trim() === '') {
    throw new DriveNotConfiguredError('GOOGLE_DRIVE_REFRESH_TOKEN');
  }
  return v;
}

export function hasGoogleOAuthClient(): boolean {
  return !!process.env.GOOGLE_OAUTH_CLIENT_ID?.trim() && !!process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim();
}

export function hasDriveRefreshToken(): boolean {
  return !!process.env.GOOGLE_DRIVE_REFRESH_TOKEN?.trim();
}

/** 라우트가 503 "드라이브 미연결" 로 바꿔 응답할 수 있도록 따로 구분한다. */
export class DriveNotConfiguredError extends Error {
  constructor(missing: string) {
    super(`[env] 드라이브 연동 환경 변수가 비어 있습니다: ${missing}`);
    this.name = 'DriveNotConfiguredError';
  }
}
