import 'server-only';
import { NextResponse } from 'next/server';
import { requireGoogleMapsKey } from '@/lib/env';
import { callerReferer } from '@/lib/places/referer';

export const runtime = 'nodejs';

/**
 * Places (New) 사진 프록시.
 *   GET /api/places/photo?name=places/{ID}/photos/{PHOTO}&w=800
 *   → Google 에 서버 쪽 키로 요청 → 이미지 스트림 반환.
 *   브라우저에는 이 라우트만 노출되고 API 키는 URL 에 실리지 않는다.
 */

const MAX_WIDTH = 1600;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const name = url.searchParams.get('name') ?? '';
  const wRaw = Number(url.searchParams.get('w') ?? '800');
  const w = Math.max(64, Math.min(MAX_WIDTH, Number.isFinite(wRaw) ? wRaw : 800));

  // photo name 은 반드시 "places/{ID}/photos/{PHOTO}" 형식. 경로 탈출 방지.
  if (!/^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/.test(name)) {
    return NextResponse.json({ error: 'invalid photo name' }, { status: 400 });
  }

  const key = requireGoogleMapsKey();
  const upstream = `https://places.googleapis.com/v1/${name}/media?maxWidthPx=${w}&key=${encodeURIComponent(key)}`;

  let res: Response;
  try {
    res = await fetch(upstream, {
      redirect: 'follow',
      // 없으면 referrer 제한에 걸려 전부 403 이 된다. referer.ts 설명 참고.
      headers: { Referer: callerReferer(req) },
    });
  } catch {
    return NextResponse.json({ error: 'upstream fetch failed' }, { status: 502 });
  }

  if (!res.ok) {
    // 403 이면 대개 이 도메인이 키의 referrer 허용 목록에 없는 것이다.
    return NextResponse.json(
      { error: 'upstream returned error', status: res.status, detail: await res.text() },
      { status: res.status === 404 ? 404 : 502 },
    );
  }

  return new Response(res.body, {
    status: 200,
    headers: {
      'Content-Type': res.headers.get('content-type') ?? 'image/jpeg',
      // 하루 브라우저 캐시, 일주일 CDN 캐시. Google 사진 URL 은 안정적이지 않지만
      // 우리는 photo name(참조) 기반이라 캐시 안전.
      'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800',
    },
  });
}
