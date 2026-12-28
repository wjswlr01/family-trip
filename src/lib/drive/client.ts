import 'server-only';
import { requireDriveRefreshToken, requireGoogleOAuthClient } from './env';

/**
 * 소유자 드라이브 클라이언트.
 *
 * 가족 각자가 구글 로그인을 하지 않는다. 소유자가 한 번 승인한 refresh token
 * (drive.file 범위 — 이 앱이 만든 파일만 접근) 으로 서버가 access token 을 받아
 * 소유자 드라이브에 폴더·업로드 세션을 만들고, 썸네일·원본을 대신 받아 준다.
 */

export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';

/** refresh token 이 만료·철회됐다 (invalid_grant). /admin/drive-connect 에서 다시 승인해야 한다. */
export class DriveAuthError extends Error {
  constructor(detail: string) {
    super(`drive auth failed: ${detail}`);
    this.name = 'DriveAuthError';
  }
}

export class DriveApiError extends Error {
  constructor(
    readonly status: number,
    detail: string,
  ) {
    super(`drive api ${status}: ${detail}`);
    this.name = 'DriveApiError';
  }
}

// -------- access token --------

let cachedToken: { value: string; expiresAt: number } | null = null;
let refreshing: Promise<string> | null = null;

async function accessToken(force = false): Promise<string> {
  if (!force && cachedToken && Date.now() < cachedToken.expiresAt) return cachedToken.value;
  // 사진 여러 장을 동시에 올리면 요청이 한꺼번에 몰린다 — 갱신은 한 번만.
  refreshing ??= refreshAccessToken().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function refreshAccessToken(): Promise<string> {
  const { clientId, clientSecret } = requireGoogleOAuthClient();
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: requireDriveRefreshToken(),
      client_id: clientId,
      client_secret: clientSecret,
    }),
  });
  const body = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  };
  if (!res.ok || !body.access_token) {
    // invalid_grant = 철회됐거나, 동의 화면이 "테스트" 상태라 7일 만에 만료됐다.
    throw new DriveAuthError(body.error_description ?? body.error ?? String(res.status));
  }
  // 만료 1분 전에 미리 갈아 끼운다.
  cachedToken = {
    value: body.access_token,
    expiresAt: Date.now() + ((body.expires_in ?? 3600) - 60) * 1000,
  };
  return body.access_token;
}

/** Authorization 을 붙여 호출. 401 이면 토큰을 새로 받아 한 번 더. */
async function driveFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const call = async (token: string) =>
    fetch(url, {
      ...init,
      headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${token}` },
    });
  let res = await call(await accessToken());
  if (res.status === 401) {
    await res.body?.cancel();
    res = await call(await accessToken(true));
  }
  return res;
}

async function driveJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  const res = await driveFetch(url, init);
  if (!res.ok) throw new DriveApiError(res.status, await res.text());
  return (await res.json()) as T;
}

// -------- 폴더 --------

const FOLDER_MIME = 'application/vnd.google-apps.folder';

export async function createFolder(name: string, parentId?: string): Promise<string> {
  const file = await driveJson<{ id: string }>(`${API}/files?fields=id`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name, mimeType: FOLDER_MIME, ...(parentId ? { parents: [parentId] } : {}) }),
  });
  return file.id;
}

// -------- 파일 --------

export type DriveFile = {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  parents?: string[];
  trashed?: boolean;
  hasThumbnail?: boolean;
  thumbnailLink?: string;
  /** 드라이브가 읽어 둔 EXIF. time 은 'YYYY:MM:DD HH:MM:SS' (시간대 없음). */
  imageMediaMetadata?: { time?: string };
};

export async function getFile(fileId: string, fields: string): Promise<DriveFile> {
  return driveJson<DriveFile>(
    `${API}/files/${encodeURIComponent(fileId)}?fields=${encodeURIComponent(fields)}`,
  );
}

/** 휴지통으로 — 영구 삭제가 아니라 소유자가 30일 안에 되살릴 수 있다. */
export async function trashFile(fileId: string): Promise<void> {
  const res = await driveFetch(`${API}/files/${encodeURIComponent(fileId)}?fields=id`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ trashed: true }),
  });
  // 이미 지워진 파일이면 목적은 달성된 것이다.
  if (res.status === 404) return;
  if (!res.ok) throw new DriveApiError(res.status, await res.text());
  await res.body?.cancel();
}

/**
 * 다른 폴더로 옮긴다. 이미 그 폴더에 있으면 아무것도 하지 않는다
 * (드라이브 화면에서 손으로 먼저 옮겨 둔 경우).
 */
export async function moveFile(fileId: string, toFolderId: string): Promise<void> {
  const file = await getFile(fileId, 'id,parents');
  const parents = file.parents ?? [];
  if (parents.length === 1 && parents[0] === toFolderId) return;
  const qs = new URLSearchParams({ addParents: toFolderId, fields: 'id' });
  const remove = parents.filter((p) => p !== toFolderId);
  if (remove.length > 0) qs.set('removeParents', remove.join(','));
  const res = await driveFetch(`${API}/files/${encodeURIComponent(fileId)}?${qs.toString()}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: '{}',
  });
  if (!res.ok) throw new DriveApiError(res.status, await res.text());
  await res.body?.cancel();
}

/**
 * resumable upload 세션을 만들고 업로드 URL 을 돌려준다.
 * 브라우저가 이 URL 로 파일을 직접 PUT 한다 — 파일이 우리 서버(Vercel 4.5MB 제한)를
 * 거치지 않는다. Origin 을 넘겨야 드라이브가 그 출처의 CORS 를 허용한다.
 */
export async function createUploadSession(input: {
  name: string;
  mimeType: string;
  size: number;
  parentId: string;
  origin: string;
}): Promise<string> {
  const res = await driveFetch(`${UPLOAD_API}/files?uploadType=resumable&fields=id`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Type': input.mimeType,
      'X-Upload-Content-Length': String(input.size),
      Origin: input.origin,
    },
    body: JSON.stringify({ name: input.name, mimeType: input.mimeType, parents: [input.parentId] }),
  });
  if (!res.ok) throw new DriveApiError(res.status, await res.text());
  await res.body?.cancel();
  const location = res.headers.get('location');
  if (!location) throw new DriveApiError(502, 'upload session has no location');
  return location;
}

/** 원본 바이트. 스트리밍이라 Vercel 응답 크기 제한에 걸리지 않는다. */
export async function downloadFile(fileId: string, range?: string | null): Promise<Response> {
  return driveFetch(
    `${API}/files/${encodeURIComponent(fileId)}?alt=media`,
    // 동영상 재생은 브라우저가 구간(Range) 으로 나눠 받는다 — 그대로 드라이브에 넘긴다.
    range ? { headers: { Range: range } } : {},
  );
}

// -------- 썸네일 --------

/**
 * thumbnailLink 는 몇 시간짜리 단기 링크다. 파일마다 매번 files.get 하지 않도록
 * 잠깐 기억해 두고, 받다가 실패하면 링크를 새로 받는다.
 */
const THUMB_LINK_TTL_MS = 30 * 60 * 1000;
const thumbLinks = new Map<string, { link: string; at: number }>();

/**
 * 드라이브가 만든 썸네일. 아직 만들어지지 않았으면(업로드 직후) 'processing'.
 * sizePx 는 긴 변 기준 — thumbnailLink 끝의 "=s220" 을 갈아 끼운다.
 */
export async function fetchThumbnail(fileId: string, sizePx: number): Promise<Response | 'processing'> {
  for (const fresh of [false, true]) {
    const link = await thumbnailLink(fileId, fresh);
    if (!link) return 'processing';
    const res = await driveFetch(withSize(link, sizePx));
    if (res.ok) return res;
    await res.body?.cancel();
    thumbLinks.delete(fileId);
  }
  return 'processing';
}

async function thumbnailLink(fileId: string, fresh: boolean): Promise<string | null> {
  const hit = thumbLinks.get(fileId);
  if (!fresh && hit && Date.now() - hit.at < THUMB_LINK_TTL_MS) return hit.link;
  const file = await getFile(fileId, 'hasThumbnail,thumbnailLink');
  if (!file.thumbnailLink) return null;
  thumbLinks.set(fileId, { link: file.thumbnailLink, at: Date.now() });
  return file.thumbnailLink;
}

function withSize(link: string, sizePx: number): string {
  return /=s\d+$/.test(link) ? link.replace(/=s\d+$/, `=s${sizePx}`) : `${link}=s${sizePx}`;
}
