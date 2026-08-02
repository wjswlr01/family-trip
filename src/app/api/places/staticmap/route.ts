import 'server-only';
import { NextResponse } from 'next/server';
import { requireGoogleMapsKey } from '@/lib/env';
import { callerReferer } from '@/lib/places/referer';

export const runtime = 'nodejs';

/**
 * Maps Static API 프록시 — 구글에 사진이 없는 장소의 대표 이미지.
 *   GET /api/places/staticmap?lat=-33.8&lng=151.2
 *
 * ⚠️ 키에 **Maps Static API** 가 허용돼 있어야 한다. 안 돼 있으면 403 이 오고
 * 호출한 쪽은 카테고리 아이콘 placeholder 로 되돌아간다.
 */

// Static API 는 size 한 변이 640 까지. scale=2 로 실제 1280×960 을 받는다.
const SIZE = '640x480';
const ZOOM = 15;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const lat = Number(url.searchParams.get('lat'));
  const lng = Number(url.searchParams.get('lng'));

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return NextResponse.json({ error: 'invalid coordinates' }, { status: 400 });
  }

  const center = `${lat.toFixed(6)},${lng.toFixed(6)}`;
  const params = new URLSearchParams({
    center,
    zoom: String(ZOOM),
    size: SIZE,
    scale: '2',
    language: 'ko',
    region: 'AU',
    markers: `color:0xE8590C|${center}`,
    key: requireGoogleMapsKey(),
  });

  let res: Response;
  try {
    res = await fetch(`https://maps.googleapis.com/maps/api/staticmap?${params}`, {
      headers: { Referer: callerReferer(req) },
    });
  } catch {
    return NextResponse.json({ error: 'upstream fetch failed' }, { status: 502 });
  }

  if (!res.ok) {
    return NextResponse.json(
      { error: 'upstream returned error', status: res.status, detail: await res.text() },
      { status: 502 },
    );
  }

  return new Response(res.body, {
    status: 200,
    headers: {
      'Content-Type': res.headers.get('content-type') ?? 'image/png',
      // 좌표가 같으면 결과도 같다. 사진 프록시와 같은 캐시 정책.
      'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800',
    },
  });
}
