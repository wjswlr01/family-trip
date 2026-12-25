import 'server-only';
import { fail, failFromError, isValidDay, loadTrip, requireUser } from '@/lib/album/server';
import { DriveApiError, moveFile, trashFile } from '@/lib/drive/client';
import { ensureDayFolder } from '@/lib/drive/folders';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

export const runtime = 'nodejs';

/**
 * 앨범 사진 삭제 — 본인이 올린 사진만.
 *   DELETE /api/album/photos/{album_photos.id}
 *
 * 드라이브 파일을 휴지통으로 보낸 다음 행을 지운다. 순서를 반대로 하면 드라이브 쪽이
 * 실패했을 때 아무도 지울 수 없는 파일이 소유자 드라이브에 남는다.
 */
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;

  const auth = await requireUser();
  if ('response' in auth) return auth.response;

  const { data: photo } = await auth.supabase
    .from('album_photos')
    .select('id, drive_file_id, uploaded_by')
    .eq('id', id)
    .maybeSingle();
  if (!photo) return fail(404, 'not_found');
  // RLS 도 막지만, 남의 사진이면 드라이브 파일을 건드리기 전에 멈춘다.
  if (photo.uploaded_by !== auth.user.id) return fail(403, 'not_owner');

  try {
    await trashFile(photo.drive_file_id as string);
  } catch (e) {
    return failFromError(e);
  }

  const { error } = await auth.supabase.from('album_photos').delete().eq('id', id);
  if (error) return fail(500, 'delete_failed', { detail: error.message });
  return new Response(null, { status: 204 });
}

const COLUMNS = 'id, trip_id, day_no, drive_file_id, file_name, mime_type, size_bytes, uploaded_by, created_at';

/**
 * 다른 Day 로 옮기기 — 가족 누구나 (남이 잘못 올린 날짜도 고칠 수 있게).
 *   PATCH /api/album/photos/{album_photos.id}  { dayNo }  → album_photos 행
 *
 * 드라이브 파일을 그 Day 폴더로 옮긴 다음 day_no 를 바꾼다. album_photos 에는 update
 * 정책이 없어서(0020) 행 수정은 서버(service_role) 가 한다 — 바꾸는 것은 day_no 하나뿐이고,
 * 요청자가 볼 수 있는 사진인지는 그 전에 요청자 권한(RLS) 으로 확인한다.
 */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;

  const auth = await requireUser();
  if ('response' in auth) return auth.response;

  const body = (await req.json().catch(() => null)) as { dayNo?: unknown } | null;
  if (!body) return fail(400, 'invalid_body');

  const { data: photo } = await auth.supabase
    .from('album_photos')
    .select(COLUMNS)
    .eq('id', id)
    .maybeSingle();
  if (!photo) return fail(404, 'not_found');

  const trip = await loadTrip(auth.supabase, photo.trip_id);
  if (!trip) return fail(404, 'trip_not_found');
  if (!isValidDay(trip, body.dayNo)) return fail(400, 'invalid_day');
  const dayNo = body.dayNo;

  try {
    const folderId = await ensureDayFolder(trip, dayNo);
    await moveFile(photo.drive_file_id as string, folderId);
  } catch (e) {
    if (e instanceof DriveApiError && e.status === 404) return fail(404, 'drive_file_missing');
    return failFromError(e);
  }

  if (photo.day_no === dayNo) {
    return Response.json(photo, { headers: { 'Cache-Control': 'no-store' } });
  }
  const { data, error } = await createSupabaseAdminClient()
    .from('album_photos')
    .update({ day_no: dayNo })
    .eq('id', id)
    .select(COLUMNS)
    .single();
  if (error) return fail(500, 'move_failed', { detail: error.message });
  return Response.json(data, { headers: { 'Cache-Control': 'no-store' } });
}
