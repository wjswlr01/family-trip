'use client';

import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { useBookings } from './use-bookings';
import { useItinerary, type ItineraryItem } from './use-itinerary';
import type { Trip } from './use-current-trip';
import { autoMode, rentcarSpans } from '@/lib/routes/mode';
import { dayDateISO, wallClockMs, wallClockToInstant } from '@/lib/routes/time';
import {
  TRAVEL_MODES,
  type SegmentRouteResult,
  type TransitLine,
  type TransitStep,
  type TravelMode,
} from '@/lib/routes/types';

export type RouteSegmentRow = {
  id: string;
  trip_id: string;
  day_no: number;
  from_item_id: string;
  to_item_id: string;
  mode: TravelMode;
  mode_override: boolean;
  duration_sec: number | null;
  distance_m: number | null;
  polyline: string | null;
  input_key: string | null;
  transit_lines: TransitLine[] | null;
  transit_steps: TransitStep[] | null;
  computed_at: string;
};

const ROW_COLUMNS =
  'id, trip_id, day_no, from_item_id, to_item_id, mode, mode_override, duration_sec, distance_m, polyline, input_key, transit_lines, transit_steps, computed_at';

const pairKey = (fromId: string, toId: string) => `${fromId}|${toId}`;

/** 저장된 구간 캐시 전체. 수단 override 와 이전 계산 결과가 여기에 있다. */
export function useRouteSegmentRows(tripId: string | null | undefined) {
  return useQuery<Map<string, RouteSegmentRow>>({
    queryKey: ['route-segments', tripId],
    enabled: !!tripId,
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('route_segments')
        .select(ROW_COLUMNS)
        .eq('trip_id', tripId);
      if (error) throw error;
      const map = new Map<string, RouteSegmentRow>();
      for (const row of (data ?? []) as RouteSegmentRow[]) {
        map.set(pairKey(row.from_item_id, row.to_item_id), row);
      }
      return map;
    },
  });
}

export type DaySegment = {
  key: string;
  fromItem: ItineraryItem;
  toItem: ItineraryItem;
  mode: TravelMode;
  isOverride: boolean;
  status: 'loading' | 'ready' | 'error';
  durationSec: number | null;
  distanceM: number | null;
  polyline: string | null;
  transitLines: TransitLine[];
  transitSteps: TransitStep[];
  /** 여행일 시간표가 아직 없어 같은 요일로 추정한 값. */
  estimated: boolean;
  errorMsg: string | null;
};

/**
 * 선택한 Day 의 인접 장소 쌍마다 이동 정보를 만든다.
 *
 * 재계산은 input_key(출발·도착 장소 + 출발 벽시계 + 수단)가 달라졌을 때만 한다.
 * 같은 구간을 반복 호출하지 않도록 결과를 route_segments 에 저장하고,
 * React Query 키에 Day 전체 서명을 넣어 화면 재진입 시에도 재호출하지 않는다.
 */
export function useDayRoutes(trip: Trip | null | undefined, dayNo: number) {
  const itineraryQ = useItinerary(trip?.id);
  const bookingsQ = useBookings(trip?.id);
  const rowsQ = useRouteSegmentRows(trip?.id);

  const items = useMemo(
    () => (itineraryQ.data ?? []).filter((it) => it.day_no === dayNo),
    [itineraryQ.data, dayNo],
  );

  const spans = useMemo(() => rentcarSpans(bookingsQ.data), [bookingsQ.data]);
  const rows = rowsQ.data;

  const plans = useMemo(() => {
    if (!trip || !rows) return [];
    return buildPlans(trip, dayNo, items, spans, rows);
  }, [trip, dayNo, items, spans, rows]);

  const signature = plans.map((p) => p.inputKey).join(';');
  const ready = !!trip && !!rows && itineraryQ.isSuccess && bookingsQ.isSuccess;

  const routesQ = useQuery<Map<string, SegmentOutcome>>({
    queryKey: ['day-routes', trip?.id, dayNo, signature],
    enabled: ready && plans.length > 0,
    staleTime: Infinity,
    retry: false,
    queryFn: () => resolveDayRoutes(plans, rows!),
  });

  const segments = useMemo<DaySegment[]>(() => {
    return plans.map((p) => {
      const outcome = routesQ.data?.get(p.key);
      if (!outcome) {
        return {
          key: p.key,
          fromItem: p.fromItem,
          toItem: p.toItem,
          mode: p.mode,
          isOverride: p.isOverride,
          status: 'loading',
          durationSec: null,
          distanceM: null,
          polyline: null,
          transitLines: [],
          transitSteps: [],
          estimated: false,
          errorMsg: null,
        };
      }
      return {
        key: p.key,
        fromItem: p.fromItem,
        toItem: p.toItem,
        mode: p.mode,
        isOverride: p.isOverride,
        status: outcome.error ? 'error' : 'ready',
        durationSec: outcome.result?.durationSec ?? null,
        distanceM: outcome.result?.distanceM ?? null,
        polyline: outcome.result?.polyline ?? null,
        transitLines: outcome.result?.transitLines ?? [],
        transitSteps: outcome.result?.transitSteps ?? [],
        estimated: outcome.result?.estimated ?? false,
        errorMsg: outcome.error ?? null,
      };
    });
  }, [plans, routesQ.data]);

  return {
    segments,
    // 구간 캐시를 못 읽으면 계산을 아예 시작하지 않는다 (매번 Routes API 를
    // 새로 호출해 비용이 새는 것보다 낫다). 대신 이유를 화면에 드러낸다.
    // Supabase 는 Error 가 아닌 PostgrestError 를 던지므로 message 를 직접 꺼낸다.
    cacheError: rowsQ.error ? errorMessage(rowsQ.error) : null,
    retry: () => void routesQ.refetch(),
  };
}

function errorMessage(e: unknown): string {
  if (typeof e === 'object' && e !== null && 'message' in e) {
    return String((e as { message: unknown }).message);
  }
  return '알 수 없는 오류';
}

/** 구간 수단 토글 — drive → transit → walk → drive. 저장 시 mode_override=true. */
export function useToggleSegmentMode() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (seg: {
      trip_id: string;
      day_no: number;
      from_item_id: string;
      to_item_id: string;
      mode: TravelMode;
    }) => {
      const next = TRAVEL_MODES[(TRAVEL_MODES.indexOf(seg.mode) + 1) % TRAVEL_MODES.length]!;
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from('route_segments').upsert(
        {
          trip_id: seg.trip_id,
          day_no: seg.day_no,
          from_item_id: seg.from_item_id,
          to_item_id: seg.to_item_id,
          mode: next,
          mode_override: true,
          // 새 수단의 결과는 아직 없다. 비워 두면 input_key 불일치로 재계산된다.
          input_key: null,
          duration_sec: null,
          distance_m: null,
          polyline: null,
          transit_lines: null,
          transit_steps: null,
        },
        { onConflict: 'from_item_id,to_item_id' },
      );
      if (error) throw error;
    },
    onSettled: (_d, _e, vars) => {
      qc.invalidateQueries({ queryKey: ['route-segments', vars.trip_id] });
    },
  });
}

// -------- 내부 --------

type SegmentPlan = {
  key: string;
  fromItem: ItineraryItem;
  toItem: ItineraryItem;
  mode: TravelMode;
  isOverride: boolean;
  inputKey: string;
  departureISO: string;
  tripId: string;
  dayNo: number;
};

type SegmentOutcome = { result?: SegmentRouteResult; error?: string };

function buildPlans(
  trip: Trip,
  dayNo: number,
  items: ItineraryItem[],
  spans: ReturnType<typeof rentcarSpans>,
  rows: Map<string, RouteSegmentRow>,
): SegmentPlan[] {
  const dayDate = dayDateISO(trip.start_date, dayNo);
  const plans: SegmentPlan[] = [];

  for (let i = 0; i < items.length - 1; i++) {
    const fromItem = items[i]!;
    const toItem = items[i + 1]!;
    const key = pairKey(fromItem.id, toItem.id);
    const row = rows.get(key);
    const departHHmm = fromItem.time.slice(0, 5);

    const mode: TravelMode = row?.mode_override
      ? row.mode
      : autoMode(wallClockMs(dayDate, departHHmm), spans);

    plans.push({
      key,
      fromItem,
      toItem,
      mode,
      isOverride: row?.mode_override ?? false,
      inputKey: `${fromItem.place.id}|${toItem.place.id}|${dayDate}T${departHHmm}|${mode}`,
      departureISO: wallClockToInstant(dayDate, departHHmm).toISOString(),
      tripId: trip.id,
      dayNo,
    });
  }
  return plans;
}

async function resolveDayRoutes(
  plans: SegmentPlan[],
  rows: Map<string, RouteSegmentRow>,
): Promise<Map<string, SegmentOutcome>> {
  const out = new Map<string, SegmentOutcome>();

  // 순차 처리 — Day 하나에 구간이 몇 개 안 되고, Routes API 쿼터를 아낀다.
  for (const plan of plans) {
    const row = rows.get(plan.key);
    const estKey = estimateKey(plan.inputKey);
    if (
      row &&
      (row.input_key === plan.inputKey || row.input_key === estKey) &&
      row.duration_sec !== null &&
      // 0007 이전에 캐시된 transit 구간에는 탑승 안내가 없다. 딱 한 번 다시 계산한다
      // (결과가 비어도 [] 로 저장되므로 반복 호출로 이어지지 않는다).
      !(plan.mode === 'transit' && row.transit_steps === null)
    ) {
      out.set(plan.key, {
        result: {
          durationSec: row.duration_sec,
          distanceM: row.distance_m ?? 0,
          polyline: row.polyline,
          transitLines: row.transit_lines ?? [],
          transitSteps: row.transit_steps ?? [],
          estimated: row.input_key === estKey,
        },
      });
      continue;
    }

    try {
      const result = await fetchSegment(plan);
      out.set(plan.key, { result });
      await persistSegment(plan, row, result, result.estimated ? estKey : plan.inputKey);
    } catch (e) {
      out.set(plan.key, { error: errorMessage(e) });
    }
  }

  return out;
}

async function fetchSegment(plan: SegmentPlan): Promise<SegmentRouteResult> {
  const res = await fetch('/api/routes/segment', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      origin: { lat: plan.fromItem.place.lat, lng: plan.fromItem.place.lng },
      destination: { lat: plan.toItem.place.lat, lng: plan.toItem.place.lng },
      mode: plan.mode,
      departureTime: plan.departureISO,
    }),
  });
  // 세션이 끊기면 proxy 가 /login 으로 리다이렉트해 HTML 이 200 으로 돌아온다.
  if (res.redirected) throw new Error('로그인이 필요합니다');
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? '경로를 계산하지 못했습니다');
  }
  return (await res.json()) as SegmentRouteResult;
}

/**
 * 추정치는 영구 캐시하면 안 된다 — 여행이 가까워져 실제 시간표가 열리면
 * 다시 계산해야 한다. input_key 에 주차를 붙여 한 주만 재사용하게 한다.
 */
function estimateKey(inputKey: string): string {
  const weeks = Math.floor(Date.now() / (7 * 86_400_000));
  return `${inputKey}|est:${weeks}`;
}

async function persistSegment(
  plan: SegmentPlan,
  row: RouteSegmentRow | undefined,
  result: SegmentRouteResult,
  inputKey: string,
): Promise<void> {
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.from('route_segments').upsert(
    {
      trip_id: plan.tripId,
      day_no: plan.dayNo,
      from_item_id: plan.fromItem.id,
      to_item_id: plan.toItem.id,
      mode: plan.mode,
      mode_override: row?.mode_override ?? false,
      duration_sec: result.durationSec,
      distance_m: result.distanceM,
      polyline: result.polyline,
      transit_lines: result.transitLines,
      transit_steps: result.transitSteps,
      input_key: inputKey,
      computed_at: new Date().toISOString(),
    },
    { onConflict: 'from_item_id,to_item_id' },
  );
  // 캐시 저장 실패는 화면에 영향을 주지 않는다 — 다음에 다시 계산될 뿐이다.
  if (error) console.warn('[routes] 구간 캐시 저장 실패', error.message);
}
