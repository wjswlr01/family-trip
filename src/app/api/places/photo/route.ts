import 'server-only';
import { NextResponse } from 'next/server';
import { requireGoogleMapsKey } from '@/lib/env';
import { refreshPhotoName } from '@/lib/places/photo-refresh';
import { callerReferer } from '@/lib/places/referer';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

/**
 * Places (New) 사진 프록시.
 *   GET /api/places/photo?name=places/{ID}/photos/{PHOTO}&w=800
 *   → Google 에 서버 쪽 키로 요청 → 이미지 스트림 반환.
 *   브라우저에는 이 라우트만 노출되고 API 키는 URL 에 실리지 않는다.
 *   photo name 이 만료됐으면 새 이름으로 갈아 끼워 응답한다 (photo-refresh.ts).
 */

const MAX_WIDTH = 1600;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const name = url.searchParams.get('name') ?? '';
  const wRaw = Number(url.searchParams.get('w') ?? '800');
  const w = Math.max(64, Math.min(MAX_WIDTH, Number.isFinite(wRaw) ? wRaw : 800));

  // photo name 은 반드시 "places/{ID}/photos/{PHOTO}" 형식. 경로 탈출 방지.
  if (!/^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/.test(name)) {
    return failure({ error: 'invalid photo name' }, 400);
  }

  const referer = callerReferer(req);
  let res = await fetchMedia(name, w, referer);

  // 400/404 = photo name 만료 (Places (New) 는 이름 캐시를 금지하고, 이름은 만료된다).
  // 새 이름을 받아 places 행을 갱신하고 다시 받는다. photo-refresh.ts 참고.
  if (res && (res.status === 400 || res.status === 404)) {
    const fresh = await refreshPhotoName(await createSupabaseServerClient(), name, referer);
    if (fresh) {
      await res.body?.cancel();
      res = await fetchMedia(fresh, w, referer);
    }
  }

  if (!res) return failure({ error: 'upstream fetch failed' }, 502);

  if (!res.ok) {
    // 403 이면 대개 이 도메인이 키의 referrer 허용 목록에 없는 것이다.
    return failure(
      { error: 'upstream returned error', status: res.status, detail: await res.text() },
      res.status === 400 || res.status === 404 ? 404 : 502,
    );
  }

  return new Response(res.body, {
    status: 200,
    headers: {
      'Content-Type': res.headers.get('content-type') ?? 'image/jpeg',
      // 하루 브라우저 캐시, 일주일 CDN 캐시. URL 의 photo name 이 만료돼도 그 URL 로
      // 받은 이미지 자체는 여전히 그 장소의 사진이라 캐시해도 된다.
      'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800',
    },
  });
}

async function fetchMedia(name: string, w: number, referer: string): Promise<Response | null> {
  const key = requireGoogleMapsKey();
  const upstream = `https://places.googleapis.com/v1/${name}/media?maxWidthPx=${w}&key=${encodeURIComponent(key)}`;
  try {
    return await fetch(upstream, {
      redirect: 'follow',
      // 없으면 referrer 제한에 걸려 전부 403 이 된다. referer.ts 설명 참고.
      headers: { Referer: referer },
    });
  } catch {
    return null;
  }
}

/** 실패 응답은 캐시하지 않는다 — 갱신이 끝난 뒤 같은 URL 을 다시 받을 수 있어야 한다. */
function failure(body: Record<string, unknown>, status: number): Response {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}
