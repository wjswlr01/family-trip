import 'server-only';
import { checkPhoto } from '@/lib/album/files';
import { fail, failFromError, isValidDay, loadTrip, requireUser } from '@/lib/album/server';
import { createUploadSession } from '@/lib/drive/client';
import { ensureDayFolder } from '@/lib/drive/folders';
import { appOrigin } from '@/lib/drive/oauth';

export const runtime = 'nodejs';

/**
 * 앨범 업로드 1단계 — 드라이브 resumable upload 세션을 만들어 업로드 URL 을 준다.
 *   POST { tripId, dayNo, fileName, size, mimeType } → { uploadUrl, mimeType }
 *
 * 파일 자체는 여기로 오지 않는다 (Vercel 요청 4.5MB 제한). 브라우저가 uploadUrl 로
 * 원본을 직접 PUT 하고, 끝나면 /api/album/complete 로 file id 를 등록한다.
 */
export async function POST(req: Request) {
  const auth = await requireUser();
  if ('response' in auth) return auth.response;

  const body = (await req.json().catch(() => null)) as {
    tripId?: unknown;
    dayNo?: unknown;
    fileName?: unknown;
    size?: unknown;
    mimeType?: unknown;
  } | null;
  if (!body) return fail(400, 'invalid_body');

  const trip = await loadTrip(auth.supabase, body.tripId);
  if (!trip) return fail(404, 'trip_not_found');
  if (!isValidDay(trip, body.dayNo)) return fail(400, 'invalid_day');

  const fileName = typeof body.fileName === 'string' ? body.fileName.trim().slice(0, 255) : '';
  if (!fileName) return fail(400, 'invalid_file_name');

  // 클라이언트도 같은 판정을 하지만 서버에서 한 번 더 본다 (형식·크기).
  const check = checkPhoto(
    fileName,
    typeof body.mimeType === 'string' ? body.mimeType : '',
    typeof body.size === 'number' ? body.size : NaN,
  );
  if (!check.ok) return fail(415, 'not_a_photo', { reason: check.reason });

  try {
    const parentId = await ensureDayFolder(trip, body.dayNo);
    const uploadUrl = await createUploadSession({
      name: fileName,
      mimeType: check.mimeType,
      size: body.size as number,
      parentId,
      // 이 출처에서 PUT 하는 것만 드라이브가 CORS 로 허용한다.
      origin: req.headers.get('origin') ?? appOrigin(req),
    });
    return Response.json(
      { uploadUrl, mimeType: check.mimeType },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (e) {
    return failFromError(e);
  }
}
