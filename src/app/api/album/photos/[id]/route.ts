import 'server-only';
import { fail, failFromError, requireUser } from '@/lib/album/server';
import { trashFile } from '@/lib/drive/client';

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
