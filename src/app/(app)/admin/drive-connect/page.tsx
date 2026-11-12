import Link from 'next/link';
import { headers } from 'next/headers';
import { ChevronLeft, CircleCheck, CircleAlert } from 'lucide-react';
import { hasDriveRefreshToken, hasGoogleOAuthClient } from '@/lib/drive/env';
import { CALLBACK_PATH } from '@/lib/drive/oauth';

/**
 * 드라이브 연결 — 소유자가 한 번만 들어오는 화면.
 *
 * 가족은 구글 로그인을 하지 않는다. 소유자가 여기서 승인하면 refresh token 이 한 번
 * 표시되고, 그 값을 GOOGLE_DRIVE_REFRESH_TOKEN 에 넣으면 서버가 그 권한으로 소유자
 * 드라이브에 사진을 올린다. 환경 변수 값 자체는 이 화면에 절대 보여 주지 않는다.
 */
export default async function DriveConnectPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  const redirectUri = `${proto}://${host}${CALLBACK_PATH}`;

  const hasClient = hasGoogleOAuthClient();
  const connected = hasDriveRefreshToken();

  return (
    <div className="flex flex-col pb-[calc(var(--spacing-tabbar)+24px)]">
      <header className="sticky top-0 z-20 flex items-center gap-1 border-b border-hairline bg-card px-2 py-2">
        <Link
          href="/trip-settings"
          aria-label="뒤로"
          className="grid h-11 w-11 flex-none place-items-center rounded-button text-text"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={1.5} />
        </Link>
        <h1 className="min-w-0 flex-1 truncate pr-3 text-body-lg font-semibold text-text">
          드라이브 연결
        </h1>
      </header>

      <div className="flex flex-col gap-5 px-6 py-6">
        <p className="text-body-sm text-text-muted">
          앨범 사진은 소유자의 구글 드라이브 <b className="text-text">시드니 가족여행</b> 폴더에
          원본으로 저장됩니다. 소유자가 한 번만 승인하면 가족은 구글 로그인 없이 사진을 올릴 수
          있어요. 권한은 <b className="text-text">drive.file</b> — 이 앱이 만든 폴더·파일만
          접근합니다.
        </p>

        <ul className="flex flex-col gap-2 rounded-card border border-hairline bg-card p-4 text-body-sm">
          <Status ok={hasClient} label="OAuth 클라이언트 (GOOGLE_OAUTH_CLIENT_ID · SECRET)" />
          <Status ok={connected} label="드라이브 권한 (GOOGLE_DRIVE_REFRESH_TOKEN)" />
        </ul>

        {error === 'not_configured' && (
          <p className="rounded-card border border-danger-subtle-border bg-danger-subtle p-4 text-body-sm text-danger-strong">
            OAuth 클라이언트 환경 변수가 비어 있어요. README 의 &ldquo;Google Drive (앨범)&rdquo; 절차대로
            발급해 넣고 서버를 다시 시작하세요.
          </p>
        )}

        <div className="flex flex-col gap-1.5">
          <span className="text-label font-semibold text-text-muted">이 주소의 리디렉션 URI</span>
          <code className="break-all rounded-card border border-hairline bg-card p-3 text-body-sm text-text">
            {redirectUri}
          </code>
          <span className="text-caption text-text-muted">
            GCP 콘솔 → OAuth 클라이언트의 &ldquo;승인된 리디렉션 URI&rdquo; 에 글자 그대로 있어야 합니다.
          </span>
        </div>

        {/* 서버가 리디렉트하는 라우트라 Link 가 아니라 a — 클라이언트 라우팅으로 가로채면 안 된다. */}
        <a
          href="/api/admin/drive-connect/start"
          className="grid h-13 place-items-center rounded-button bg-accent text-body-lg font-semibold text-white"
        >
          {connected ? '다시 승인하기' : '구글 드라이브 연결하기'}
        </a>
        <p className="text-caption text-text-muted">
          승인을 마치면 refresh token 이 한 번 표시됩니다. .env.local 과 Vercel 의
          GOOGLE_DRIVE_REFRESH_TOKEN 에 넣고 서버를 다시 시작(재배포)하세요.
          {connected && ' 다시 승인하면 새 토큰으로 바꿔 넣어야 합니다.'}
        </p>
      </div>
    </div>
  );
}

function Status({ ok, label }: { ok: boolean; label: string }) {
  const Icon = ok ? CircleCheck : CircleAlert;
  return (
    <li className="flex items-start gap-2">
      <Icon
        className={ok ? 'mt-0.5 h-4 w-4 flex-none text-success' : 'mt-0.5 h-4 w-4 flex-none text-warning'}
        strokeWidth={1.75}
      />
      <span className={ok ? 'text-text' : 'text-text-muted'}>
        {label} — {ok ? '설정됨' : '없음'}
      </span>
    </li>
  );
}
