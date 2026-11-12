import 'server-only';
import { fail, failFromError, requireUser } from '@/lib/album/server';
import { fetchThumbnail } from '@/lib/drive/client';

export const runtime = 'nodejs';

/**
 * 앨범 썸네일 프록시.
 *   GET /api/album/thumb?id={album_photos.id}&size=grid|view
 *
 * 원본은 무겁고 HEIC 는 브라우저마다 안 보일 수 있어서, 그리드·뷰어는 드라이브가 만든
 * 썸네일(JPEG/PNG)을 쓴다. 원본은 [원본 다운로드](/api/album/download) 에서만.
 *
 * 드라이브 file id 가 아니라 album_photos.id 를 받는다 — 앨범에 등록된 사진만 꺼낼 수 있다.
 * 업로드 직후엔 썸네일이 아직 없어 404(no-store) 를 주고, 화면이 "처리 중" 으로 다시 시도한다.
 */

const SIZES = {
  grid: 400, // 3열 그리드 한 칸 (폰 폭 기준 ~130px × 3x)
  view: 2048, // 전체 화면 뷰어 — 긴 변
} as const;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const id = url.searchParams.get('id') ?? '';
  const size = url.searchParams.get('size') === 'view' ? 'view' : 'grid';

  const auth = await requireUser();
  if ('response' in auth) return auth.response;

  const { data: photo } = await auth.supabase
    .from('album_photos')
    .select('drive_file_id')
    .eq('id', id)
    .maybeSingle();
  if (!photo) return fail(404, 'not_found');

  try {
    const res = await fetchThumbnail(photo.drive_file_id as string, SIZES[size]);
    if (res === 'processing') return fail(404, 'thumbnail_processing');

    return new Response(res.body, {
      status: 200,
      headers: {
        'Content-Type': res.headers.get('content-type') ?? 'image/jpeg',
        // 가족 사진이라 private — CDN 이 캐시하면 로그인 없이도 URL 만으로 보인다.
        // 같은 id 의 썸네일은 바뀌지 않으니 브라우저에는 길게 둔다.
        'Cache-Control': 'private, max-age=604800, immutable',
      },
    });
  } catch (e) {
    return failFromError(e);
  }
}
