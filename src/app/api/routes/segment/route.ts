import 'server-only';
import { NextResponse } from 'next/server';
import { requireGoogleRoutesKey } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type {
  SegmentRouteResult,
  TransitLine,
  TransitStep,
  TravelMode,
} from '@/lib/routes/types';

export const runtime = 'nodejs';

/**
 * 두 장소 사이 한 구간의 이동시간·거리·polyline.
 *   POST /api/routes/segment
 *   { origin:{lat,lng}, destination:{lat,lng}, mode:'drive'|'transit'|'walk', departureTime? }
 *
 * GOOGLE_ROUTES_API_KEY 는 오직 이 라우트에서만 쓰인다 (SPEC §5 서버 전용).
 * 캐싱은 호출자(route_segments 테이블)가 담당한다 — 여기서는 항상 실제로 호출한다.
 */

const COMPUTE_ROUTES_URL = 'https://routes.googleapis.com/directions/v2:computeRoutes';

// 탑승 안내(정류장·시각·방면·정차 수)는 같은 응답에 들어 있다. 필드마스크만
// 넓히면 되므로 호출 횟수는 늘지 않는다.
const FIELD_MASK = [
  'routes.duration',
  'routes.distanceMeters',
  'routes.polyline.encodedPolyline',
  'routes.legs.steps.travelMode',
  'routes.legs.steps.staticDuration',
  'routes.legs.steps.transitDetails.headsign',
  'routes.legs.steps.transitDetails.stopCount',
  'routes.legs.steps.transitDetails.stopDetails.departureStop.name',
  'routes.legs.steps.transitDetails.stopDetails.departureTime',
  'routes.legs.steps.transitDetails.stopDetails.arrivalStop.name',
  'routes.legs.steps.transitDetails.stopDetails.arrivalTime',
  'routes.legs.steps.transitDetails.transitLine.vehicle.type',
  'routes.legs.steps.transitDetails.transitLine.nameShort',
  'routes.legs.steps.transitDetails.transitLine.name',
].join(',');

const GOOGLE_TRAVEL_MODE: Record<TravelMode, string> = {
  drive: 'DRIVE',
  transit: 'TRANSIT',
  walk: 'WALK',
};

export async function POST(req: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 });
  }

  const parsed = parseBody(body);
  if ('error' in parsed) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const { origin, destination, mode, departureTime } = parsed;

  let outcome = await computeRoute(origin, destination, mode, departureTime);
  if ('error' in outcome) {
    return NextResponse.json({ error: outcome.error }, { status: outcome.status });
  }

  // 대중교통 시간표는 두어 달치만 공개된다. 여행이 아직 멀면 그 날짜의 노선이
  // 없어 빈 응답이 온다 — 요일·시각을 유지한 채 주 단위로 앞당겨 재조회해
  // 대략치라도 보여준다 (estimated=true). 여행이 가까워지면 자동으로 실제
  // 시간표를 쓴다.
  let estimated = false;
  if (!outcome.route && mode === 'transit' && departureTime) {
    const shifted = shiftIntoScheduleWindow(departureTime);
    if (shifted) {
      const retry = await computeRoute(origin, destination, mode, shifted);
      if ('error' in retry) {
        return NextResponse.json({ error: retry.error }, { status: retry.status });
      }
      outcome = retry;
      estimated = true;
    }
  }

  const route = outcome.route;
  if (!route) {
    // 심야 등 정말로 운행 편이 없는 시간대.
    return NextResponse.json({ error: '경로를 찾지 못했습니다' }, { status: 404 });
  }

  const result: SegmentRouteResult = {
    durationSec: parseDuration(route.duration),
    distanceM: route.distanceMeters ?? 0,
    polyline: route.polyline?.encodedPolyline ?? null,
    transitLines: extractTransitLines(route),
    // 차량·도보에는 안내할 단계가 없다 (도보 한 줄뿐).
    transitSteps: mode === 'transit' ? extractTransitSteps(route) : [],
    estimated,
  };
  return NextResponse.json(result);
}

async function computeRoute(
  origin: { lat: number; lng: number },
  destination: { lat: number; lng: number },
  mode: TravelMode,
  departureTime: string | undefined,
): Promise<{ route: ComputeRoute | undefined } | { error: string; status: number }> {
  const payload: Record<string, unknown> = {
    origin: { location: { latLng: { latitude: origin.lat, longitude: origin.lng } } },
    destination: {
      location: { latLng: { latitude: destination.lat, longitude: destination.lng } },
    },
    travelMode: GOOGLE_TRAVEL_MODE[mode],
    languageCode: 'ko',
    regionCode: 'AU',
    units: 'METRIC',
    computeAlternativeRoutes: false,
  };
  // routingPreference 는 DRIVE/TWO_WHEELER 에서만 허용된다.
  if (mode === 'drive') payload.routingPreference = 'TRAFFIC_AWARE';
  // 과거 시각은 Routes API 가 거부한다 — 생략하면 "지금 출발" 로 계산된다.
  if (departureTime) payload.departureTime = departureTime;

  let res: Response;
  try {
    res = await fetch(COMPUTE_ROUTES_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'X-Goog-Api-Key': requireGoogleRoutesKey(),
        'X-Goog-FieldMask': FIELD_MASK,
      },
      body: JSON.stringify(payload),
    });
  } catch {
    return { error: '경로 서버에 연결하지 못했습니다', status: 502 };
  }

  if (!res.ok) {
    // 상세 메시지는 서버 로그에만 남긴다 (키·쿼터 정보가 섞일 수 있음).
    console.error('[routes] computeRoutes failed', res.status, await res.text());
    return { error: '경로를 계산하지 못했습니다', status: 502 };
  }

  const json = (await res.json()) as ComputeRoutesResponse;
  return { route: json.routes?.[0] };
}

const WEEK_MS = 7 * 86_400_000;
/** 시간표가 공개된 구간(약 3주 이내)으로 요일·시각을 유지한 채 앞당긴다. */
function shiftIntoScheduleWindow(departureTime: string): string | null {
  const limit = Date.now() + 21 * 86_400_000;
  let t = Date.parse(departureTime);
  if (t <= limit) return null;
  // 7일 단위라 요일과 현지 시각이 유지된다 (서머타임 경계를 넘으면 1시간 차이).
  t -= Math.ceil((t - limit) / WEEK_MS) * WEEK_MS;
  return t > Date.now() + 3_600_000 ? new Date(t).toISOString() : null;
}

// -------- 입력 검증 --------

type ParsedBody = {
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  mode: TravelMode;
  departureTime?: string;
};

function parseBody(body: unknown): ParsedBody | { error: string } {
  if (typeof body !== 'object' || body === null) return { error: 'invalid body' };
  const b = body as Record<string, unknown>;

  const origin = parseLatLng(b.origin);
  if (!origin) return { error: 'invalid origin' };
  const destination = parseLatLng(b.destination);
  if (!destination) return { error: 'invalid destination' };

  const mode = b.mode;
  if (mode !== 'drive' && mode !== 'transit' && mode !== 'walk') {
    return { error: 'invalid mode' };
  }

  let departureTime: string | undefined;
  if (typeof b.departureTime === 'string' && b.departureTime !== '') {
    const t = Date.parse(b.departureTime);
    if (Number.isNaN(t)) return { error: 'invalid departureTime' };
    // 과거 출발은 Routes API 가 INVALID_ARGUMENT 로 거절한다. 조용히 버린다.
    if (t > Date.now() + 60_000) departureTime = new Date(t).toISOString();
  }

  return { origin, destination, mode, departureTime };
}

function parseLatLng(v: unknown): { lat: number; lng: number } | null {
  if (typeof v !== 'object' || v === null) return null;
  const { lat, lng } = v as Record<string, unknown>;
  if (typeof lat !== 'number' || typeof lng !== 'number') return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

// -------- 응답 파싱 --------

function parseDuration(d: string | undefined): number {
  const n = Number((d ?? '').replace(/s$/, ''));
  return Number.isFinite(n) ? Math.round(n) : 0;
}

function extractTransitLines(route: ComputeRoute): TransitLine[] {
  const out: TransitLine[] = [];
  const seen = new Set<string>();
  for (const leg of route.legs ?? []) {
    for (const step of leg.steps ?? []) {
      const line = step.transitDetails?.transitLine;
      if (!line) continue;
      const vehicle = line.vehicle?.type ?? 'OTHER';
      const name = line.nameShort ?? line.name ?? '';
      const key = `${vehicle}|${name}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ vehicle, name });
    }
  }
  return out;
}

/**
 * 승·하차 안내. 실제 응답에는 30초짜리 도보가 여러 조각으로 쪼개져 오므로
 * (예: Manly Wharf 앞에서 WALK 8개) 이어지는 도보를 하나로 합친다.
 */
function extractTransitSteps(route: ComputeRoute): TransitStep[] {
  const out: TransitStep[] = [];
  for (const leg of route.legs ?? []) {
    for (const step of leg.steps ?? []) {
      const details = step.transitDetails;
      if (!details?.transitLine) {
        const last = out[out.length - 1];
        const sec = parseDuration(step.staticDuration);
        if (last?.kind === 'walk') last.durationSec += sec;
        else out.push({ kind: 'walk', durationSec: sec });
        continue;
      }
      const stops = details.stopDetails;
      out.push({
        kind: 'ride',
        line: {
          vehicle: details.transitLine.vehicle?.type ?? 'OTHER',
          name: details.transitLine.nameShort ?? details.transitLine.name ?? '',
        },
        headsign: details.headsign ?? null,
        stopCount: details.stopCount ?? null,
        from: {
          name: stops?.departureStop?.name ?? '',
          time: stops?.departureTime ?? null,
        },
        to: { name: stops?.arrivalStop?.name ?? '', time: stops?.arrivalTime ?? null },
      });
    }
  }
  // 1분도 안 되는 도보는 안내에 도움이 되지 않는다.
  return out.filter((s) => s.kind !== 'walk' || s.durationSec >= 60);
}

type ComputeRoutesResponse = { routes?: ComputeRoute[] };
type ComputeRoute = {
  duration?: string;
  distanceMeters?: number;
  polyline?: { encodedPolyline?: string };
  legs?: {
    steps?: {
      staticDuration?: string;
      transitDetails?: {
        headsign?: string;
        stopCount?: number;
        stopDetails?: {
          departureStop?: { name?: string };
          departureTime?: string;
          arrivalStop?: { name?: string };
          arrivalTime?: string;
        };
        transitLine?: {
          vehicle?: { type?: string };
          nameShort?: string;
          name?: string;
        };
      };
    }[];
  }[];
};
