import 'server-only';
import { fail, failFromError, isValidDay, loadTrip, requireUser } from '@/lib/album/server';
import { parseTakenAt } from '@/lib/album/taken';
import { DriveApiError, getFile } from '@/lib/drive/client';
import { ensureDayFolder } from '@/lib/drive/folders';

export const runtime = 'nodejs';

const COLUMNS = 'id, trip_id, day_no, drive_file_id, file_name, mime_type, size_bytes, uploaded_by, created_at';

/**
 * 앨범 업로드 마지막 단계 — 드라이브에 올라간 파일을 album_photos 에 등록한다.
 *   POST { tripId, dayNo, fileId, takenAt? } → album_photos 행
 *
 * takenAt 은 브라우저가 읽은 촬영 시각. 있으면 created_at 에 넣어 탭 안 정렬·뷰어 표시에 쓴다
 * (촬영 시각 칸이 따로 없다). 없거나 이상하면 지금 시각 그대로.
 *
 * 클라이언트가 보낸 이름·크기를 믿지 않고 드라이브에서 다시 읽는다. 그 Day 폴더에 있는
 * 사진인지도 확인한다 — 아무 file id 나 등록해 남의 드라이브 파일을 끌어오지 못하게.
 * 같은 파일을 두 번 등록하면(응답 유실 후 재시도) 이미 있는 행을 돌려준다.
 */
export async function POST(req: Request) {
  const auth = await requireUser();
  if ('response' in auth) return auth.response;

  const body = (await req.json().catch(() => null)) as {
    tripId?: unknown;
    dayNo?: unknown;
    fileId?: unknown;
    takenAt?: unknown;
  } | null;
  if (!body || typeof body.fileId !== 'string' || !/^[A-Za-z0-9_-]+$/.test(body.fileId)) {
    return fail(400, 'invalid_body');
  }

  const trip = await loadTrip(auth.supabase, body.tripId);
  if (!trip) return fail(404, 'trip_not_found');
  if (!isValidDay(trip, body.dayNo)) return fail(400, 'invalid_day');

  const { data: existing } = await auth.supabase
    .from('album_photos')
    .select(COLUMNS)
    .eq('drive_file_id', body.fileId)
    .maybeSingle();
  if (existing) return Response.json(existing, { headers: { 'Cache-Control': 'no-store' } });

  try {
    const [file, folderId] = await Promise.all([
      getFile(body.fileId, 'id,name,mimeType,size,parents,trashed'),
      ensureDayFolder(trip, body.dayNo),
    ]);
    if (file.trashed || !file.parents?.includes(folderId)) return fail(400, 'file_not_in_album');
    if (!file.mimeType.startsWith('image/') && !file.mimeType.startsWith('video/')) {
      return fail(415, 'not_a_photo');
    }

    const row: Record<string, string | number> = {
      trip_id: trip.id,
      day_no: body.dayNo,
      drive_file_id: file.id,
      file_name: file.name,
      mime_type: file.mimeType,
      size_bytes: Number(file.size ?? 0),
      uploaded_by: auth.user.id,
    };
    const takenAt = parseTakenAt(body.takenAt);
    let { data, error } = await auth.supabase
      .from('album_photos')
      .insert(takenAt ? { ...row, created_at: takenAt } : row)
      .select(COLUMNS)
      .single();
    if (error && takenAt) {
      // created_at 을 직접 넣는 것이 막혀 있으면 촬영 시각 없이라도 등록은 되게 한다.
      ({ data, error } = await auth.supabase.from('album_photos').insert(row).select(COLUMNS).single());
    }
    if (error) return fail(500, 'save_failed', { detail: error.message });
    return Response.json(data, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    // drive.file 범위라 이 앱이 만들지 않은 파일은 404 로 보인다.
    if (e instanceof DriveApiError && e.status === 404) return fail(400, 'file_not_in_album');
    return failFromError(e);
  }
}
