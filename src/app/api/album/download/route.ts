import 'server-only';
import { fail, failFromError, requireUser } from '@/lib/album/server';
import { downloadFile } from '@/lib/drive/client';

export const runtime = 'nodejs';

/**
 * 원본 다운로드.
 *   GET /api/album/download?id={album_photos.id}
 *
 * 드라이브 파일은 소유자 것이라 가족이 드라이브 링크로는 열 수 없다. 서버가 소유자 권한으로
 * 받아 그대로 흘려보낸다. 스트리밍 응답이라 Vercel 응답 크기 제한(4.5MB) 에 걸리지 않는다.
 */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get('id') ?? '';

  const auth = await requireUser();
  if ('response' in auth) return auth.response;

  const { data: photo } = await auth.supabase
    .from('album_photos')
    .select('drive_file_id, file_name, mime_type, size_bytes')
    .eq('id', id)
    .maybeSingle();
  if (!photo) return fail(404, 'not_found');

  try {
    const res = await downloadFile(photo.drive_file_id as string);
    if (!res.ok) {
      await res.body?.cancel();
      return fail(res.status === 404 ? 404 : 502, 'download_failed');
    }

    const headers: Record<string, string> = {
      'Content-Type': (photo.mime_type as string) || 'application/octet-stream',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(photo.file_name as string)}`,
      'Cache-Control': 'private, no-store',
    };
    const length = res.headers.get('content-length');
    if (length) headers['Content-Length'] = length;
    return new Response(res.body, { status: 200, headers });
  } catch (e) {
    return failFromError(e);
  }
}
