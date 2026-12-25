import 'server-only';
import { fail, failFromError, requireUser } from '@/lib/album/server';
import { downloadFile } from '@/lib/drive/client';

export const runtime = 'nodejs';

/**
 * 원본 다운로드.
 *   GET /api/album/download?id={album_photos.id}[&inline=1]
 *
 * 드라이브 파일은 소유자 것이라 가족이 드라이브 링크로는 열 수 없다. 서버가 소유자 권한으로
 * 받아 그대로 흘려보낸다. 스트리밍 응답이라 Vercel 응답 크기 제한(4.5MB) 에 걸리지 않는다.
 *
 * inline=1 은 뷰어의 동영상 재생용 — 첨부가 아니라 바로 재생하게 하고, 브라우저가 보낸
 * Range 를 드라이브에 그대로 넘겨 206 으로 답한다 (iOS 사파리는 구간 응답이 없으면 재생을 안 한다).
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const id = url.searchParams.get('id') ?? '';
  const inline = url.searchParams.get('inline') === '1';
  const range = inline ? req.headers.get('range') : null;

  const auth = await requireUser();
  if ('response' in auth) return auth.response;

  const { data: photo } = await auth.supabase
    .from('album_photos')
    .select('drive_file_id, file_name, mime_type, size_bytes')
    .eq('id', id)
    .maybeSingle();
  if (!photo) return fail(404, 'not_found');

  try {
    const res = await downloadFile(photo.drive_file_id as string, range);
    if (!res.ok) {
      await res.body?.cancel();
      return fail(res.status === 404 ? 404 : 502, 'download_failed');
    }

    const headers: Record<string, string> = {
      'Content-Type': (photo.mime_type as string) || 'application/octet-stream',
      'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(photo.file_name as string)}`,
      'Cache-Control': 'private, no-store',
    };
    const length = res.headers.get('content-length');
    if (length) headers['Content-Length'] = length;
    if (inline) headers['Accept-Ranges'] = 'bytes';
    const contentRange = res.headers.get('content-range');
    if (res.status === 206 && contentRange) headers['Content-Range'] = contentRange;
    return new Response(res.body, { status: res.status === 206 ? 206 : 200, headers });
  } catch (e) {
    return failFromError(e);
  }
}
