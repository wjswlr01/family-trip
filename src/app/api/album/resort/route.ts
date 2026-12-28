import 'server-only';
import { fail, failFromError, loadTrip, requireUser } from '@/lib/album/server';
import { dayNoForDate, takenFromExif } from '@/lib/album/taken';
import { DriveApiError, getFile, moveFile } from '@/lib/drive/client';
import { ensureDayFolder } from '@/lib/drive/folders';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

export const runtime = 'nodejs';

const MAX_IDS = 25;
const CONCURRENCY = 5;

/**
 * 이미 올라간 사진을 촬영 시각 기준으로 다시 정리한다 (통합 올리기 이전에 올린 것들).
 *   POST { tripId, ids: album_photos.id[] (최대 25) } → { moved, updated, skipped, failed }
 *
 * 드라이브가 읽어 둔 EXIF 촬영 시각(imageMediaMetadata.time)으로 Day 와 created_at 을 맞추고,
 * Day 가 바뀌면 드라이브 폴더도 옮긴다. 촬영 시각이 없는 것(동영상·캡처·받은 사진)은 그대로 둔다.
 * 화면이 25장씩 나눠 부른다. 여러 번 돌려도 결과는 같다.
 *
 * EXIF 에는 시간대가 없다. 이 여행은 출국일만 한국(+09:00)이고 나머지는 시드니(+11:00)다.
 */
export async function POST(req: Request) {
  const auth = await requireUser();
  if ('response' in auth) return auth.response;

  const body = (await req.json().catch(() => null)) as { tripId?: unknown; ids?: unknown } | null;
  const ids = Array.isArray(body?.ids) ? body.ids.filter((v): v is string => typeof v === 'string') : [];
  if (!body || ids.length === 0 || ids.length > MAX_IDS) return fail(400, 'invalid_body');

  const trip = await loadTrip(auth.supabase, body.tripId);
  if (!trip) return fail(404, 'trip_not_found');

  // 요청자가 볼 수 있는 사진만 (RLS).
  const { data: photos, error } = await auth.supabase
    .from('album_photos')
    .select('id, day_no, drive_file_id, mime_type, created_at')
    .eq('trip_id', trip.id)
    .in('id', ids);
  if (error) return fail(500, 'load_failed', { detail: error.message });

  const admin = createSupabaseAdminClient();
  const result = { moved: 0, updated: 0, skipped: 0, failed: 0 };
  const queue = [...(photos ?? [])];

  const worker = async () => {
    for (let p = queue.shift(); p; p = queue.shift()) {
      try {
        if (!String(p.mime_type ?? '').startsWith('image/')) {
          result.skipped += 1;
          continue;
        }
        const file = await getFile(p.drive_file_id as string, 'id,imageMediaMetadata(time)');
        const wall = file.imageMediaMetadata?.time;
        const isStartDay = typeof wall === 'string' && wall.slice(0, 10).replace(/:/g, '-') === trip.start_date;
        const taken = takenFromExif(wall, null, isStartDay ? '+09:00' : '+11:00');
        if (!taken) {
          result.skipped += 1;
          continue;
        }
        const dayNo = dayNoForDate(trip.start_date, trip.end_date, taken.localDate);
        const dayChanged = dayNo !== p.day_no;
        if (dayChanged) {
          await moveFile(p.drive_file_id as string, await ensureDayFolder(trip, dayNo));
        }
        if (dayChanged || new Date(p.created_at as string).toISOString() !== taken.instant) {
          const { error: updateError } = await admin
            .from('album_photos')
            .update({ day_no: dayNo, created_at: taken.instant })
            .eq('id', p.id);
          if (updateError) throw new Error(updateError.message);
          if (dayChanged) result.moved += 1;
          else result.updated += 1;
        } else {
          result.skipped += 1;
        }
      } catch (e) {
        if (!(e instanceof DriveApiError && e.status === 404)) console.error('[album resort]', e);
        result.failed += 1;
      }
    }
  };

  try {
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  } catch (e) {
    return failFromError(e);
  }
  return Response.json(result, { headers: { 'Cache-Control': 'no-store' } });
}
