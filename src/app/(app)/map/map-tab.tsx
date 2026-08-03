'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import { ChevronRight, Star } from 'lucide-react';
import { BottomSheet, DayChip } from '@/components/ui';
import { CATEGORY_ICON, CATEGORY_LABEL } from '@/components/places/category';
import { SavePlaceSheet } from '@/components/places/save-place-sheet';
import { photoUrl, staticMapUrl } from '@/lib/places/media';
import { requireGoogleMapsKey } from '@/lib/env';
import { guessCategory, placeDetails, type PlaceDetails } from '@/lib/places/api';
import { tripDays, useCurrentTrip } from '@/lib/hooks/use-current-trip';
import { usePlaces, useSavePlace, type PlaceCategory } from '@/lib/hooks/use-places';
import { useItinerary, type ItineraryItem } from '@/lib/hooks/use-itinerary';
import { useDayRoutes, type DaySegment } from '@/lib/hooks/use-day-routes';
import { RouteLabelLayer, type RouteLabel } from '@/components/map/route-label-layer';
import { DirectionsLink } from '@/components/routes/directions-link';
import { MODE_ICON, VEHICLE_ICON } from '@/components/routes/icons';
import { TransitGuide } from '@/components/routes/transit-guide';
import {
  formatDistance,
  formatDuration,
  hasFerry,
  MODE_LABEL,
  transitSummary,
  type TravelMode,
} from '@/lib/routes/types';

const SYDNEY = { lat: -33.8688, lng: 151.2093 };

type Libs = {
  Marker: typeof google.maps.Marker;
  Polyline: typeof google.maps.Polyline;
  OverlayView: typeof google.maps.OverlayView;
  LatLng: typeof google.maps.LatLng;
  LatLngBounds: typeof google.maps.LatLngBounds;
  SymbolPath: typeof google.maps.SymbolPath;
  encoding: typeof google.maps.geometry.encoding;
};

export function MapTab({ userId }: { userId: string }) {
  const tripQ = useCurrentTrip();
  const trip = tripQ.data ?? null;
  const itineraryQ = useItinerary(trip?.id);
  const placesQ = usePlaces(trip?.id);
  const savePlace = useSavePlace();
  const qc = useQueryClient();

  const days = trip ? tripDays(trip) : [];
  const [dayNo, setDayNo] = useState(0);
  const [selected, setSelected] = useState<ItineraryItem | null>(null);
  // 구글이 그려 주는 POI 를 누른 결과. 저장 전이라 아직 우리 장소가 아니다.
  const [poiDetails, setPoiDetails] = useState<PlaceDetails | null>(null);
  const [poiError, setPoiError] = useState<string | null>(null);
  const router = useRouter();

  const { segments } = useDayRoutes(trip, dayNo);

  const items = useMemo(
    () => (itineraryQ.data ?? []).filter((it) => it.day_no === dayNo),
    [itineraryQ.data, dayNo],
  );

  const chipRefs = useRef(new Map<number, HTMLButtonElement>());
  useEffect(() => {
    chipRefs.current
      .get(dayNo)
      ?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [dayNo, days.length]);

  // ---- 지도 로드 (1회) ----
  const mapDivRef = useRef<HTMLDivElement | null>(null);
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [libs, setLibs] = useState<Libs | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setOptions({
          key: requireGoogleMapsKey(),
          v: 'weekly',
          language: 'ko',
          region: 'AU',
        });
        // 클래스마다 소속 라이브러리가 다르다 (Marker 는 'marker', LatLng·
        // LatLngBounds·SymbolPath 는 'core'). 전역 google.maps.* 대신 반환값을 쓴다.
        const [maps, marker, core, geometry] = await Promise.all([
          importLibrary('maps'),
          importLibrary('marker'),
          importLibrary('core'),
          importLibrary('geometry'),
        ]);
        if (cancelled || !mapDivRef.current) return;
        setLibs({
          Marker: marker.Marker,
          Polyline: maps.Polyline,
          OverlayView: maps.OverlayView,
          LatLng: core.LatLng,
          LatLngBounds: core.LatLngBounds,
          SymbolPath: core.SymbolPath,
          encoding: geometry.encoding,
        });
        setMap(
          new maps.Map(mapDivRef.current, {
            center: SYDNEY,
            zoom: 12,
            disableDefaultUI: true,
            zoomControl: true,
          }),
        );
      } catch (e) {
        setMapError(e instanceof Error ? e.message : '지도를 불러오지 못했습니다');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // ---- 구글 POI 클릭 ----
  // 지도에 보이는 식당·명소를 눌렀을 때 구글 기본 정보창이 아니라 우리 화면으로 잇는다.
  // 이미 저장한 곳이면 상세로, 아니면 저장 시트를 띄운다.
  const savedByGoogleId = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of placesQ.data ?? []) m.set(p.google_place_id, p.id);
    return m;
  }, [placesQ.data]);

  useEffect(() => {
    if (!map) return;
    const listener = map.addListener('click', (e: google.maps.MapMouseEvent) => {
      const placeId = (e as google.maps.IconMouseEvent).placeId;
      if (!placeId) return;
      // 구글 기본 정보창을 막는다 — 이 이벤트에만 있는 메서드다.
      e.stop();

      const savedId = savedByGoogleId.get(placeId);
      if (savedId) {
        router.push(`/places/${savedId}`);
        return;
      }

      setPoiError(null);
      // 같은 POI 를 다시 눌러도 다시 부르지 않는다 — 유료 호출이라 세션 동안 들고 있는다.
      // 자동완성 세션이 없는 단독 조회이고(토큰 없음), 리뷰·편의정보 같은 비싼 필드는
      // 저장 후 상세 화면에서 placeExtras 로 딱 한 번 받는다.
      qc.fetchQuery({
        queryKey: ['place-details', placeId],
        queryFn: () => placeDetails(placeId),
        staleTime: Infinity,
        gcTime: Infinity,
      })
        .then(setPoiDetails)
        .catch(() => setPoiError('장소 정보를 불러오지 못했어요'));
    });
    return () => listener.remove();
  }, [map, savedByGoogleId, router, qc]);

  async function onSavePoi(input: { category: PlaceCategory }) {
    if (!trip || !poiDetails) return;
    setPoiError(null);
    try {
      const saved = await savePlace.mutateAsync({
        trip_id: trip.id,
        google_place_id: poiDetails.id,
        name: poiDetails.displayName,
        lat: poiDetails.lat,
        lng: poiDetails.lng,
        address: poiDetails.formattedAddress || null,
        rating: poiDetails.rating,
        user_rating_count: poiDetails.userRatingCount,
        photo_ref: poiDetails.photoName,
        photo_refs: poiDetails.photoNames,
        opening_hours: poiDetails.openingHours,
        category: input.category,
        created_by: userId,
      });
      setPoiDetails(null);
      router.push(`/places/${saved.id}`);
    } catch (e) {
      setPoiError(e instanceof Error ? e.message : '저장 실패');
    }
  }

  // ---- 마커 · 폴리라인 ----
  const overlaysRef = useRef<{ setMap: (m: google.maps.Map | null) => void }[]>([]);

  const markerPositions = useMemo(
    () => items.map((it) => ({ lat: it.place.lat, lng: it.place.lng })),
    [items],
  );

  // 폴리라인 좌표는 선 그리기와 라벨 위치 계산에 모두 쓰인다. 한 번만 디코딩한다.
  const paths = useMemo(() => {
    if (!libs) return [];
    return segments
      .filter((seg) => seg.polyline)
      .map((seg) => ({ seg, path: libs.encoding.decodePath(seg.polyline!) }));
  }, [libs, segments]);

  const labels = useMemo<RouteLabel[]>(
    () => paths.flatMap(({ seg, path }) => labelFor(seg, path) ?? []),
    [paths],
  );

  useEffect(() => {
    if (!map || !libs) return;

    for (const o of overlaysRef.current) o.setMap(null);
    overlaysRef.current = [];

    const bounds = new libs.LatLngBounds();

    items.forEach((it, i) => {
      const position = { lat: it.place.lat, lng: it.place.lng };
      // AdvancedMarkerElement 는 Cloud 콘솔에 등록한 mapId 를 요구한다.
      // 별도 인프라 설정 없이 순번을 보여주려고 label 을 지원하는 Marker 를 쓴다.
      const marker = new libs.Marker({
        map,
        position,
        title: it.place.name,
        zIndex: 10,
        label: {
          text: String(i + 1),
          color: cssVar('--color-card'),
          fontSize: '12px',
          fontWeight: '600',
        },
        icon: {
          path: libs.SymbolPath.CIRCLE,
          scale: 13,
          fillColor: cssVar('--color-accent'),
          fillOpacity: 1,
          strokeColor: cssVar('--color-card'),
          strokeWeight: 2,
        },
      });
      marker.addListener('click', () => setSelected(it));
      overlaysRef.current.push(marker);
      bounds.extend(position);
    });

    for (const { seg, path } of paths) {
      const line = new libs.Polyline({ map, path, ...strokeFor(seg.mode) });
      overlaysRef.current.push(line);
      for (const p of path) bounds.extend(p);
    }

    if (!bounds.isEmpty()) {
      map.fitBounds(bounds, 56);
      // 장소가 하나뿐이면 fitBounds 가 과도하게 확대한다.
      if (items.length === 1) map.setZoom(15);
    }
  }, [map, libs, items, paths]);

  const selectedIndex = selected ? items.findIndex((it) => it.id === selected.id) : -1;

  return (
    <div className="flex flex-col">
      <div className="border-b border-hairline bg-card px-6 pb-3 pt-3">
        <h1 className="pb-3 text-title-lg font-semibold text-text">지도</h1>
        <div className="no-scrollbar -mx-6 flex snap-x gap-2 overflow-x-auto scroll-px-6 px-6">
          {days.map((d) => (
            <DayChip
              key={d.day}
              ref={(el) => {
                if (el) chipRefs.current.set(d.day, el);
                else chipRefs.current.delete(d.day);
              }}
              day={d.day}
              dateLabel={d.label}
              active={dayNo === d.day}
              onClick={() => setDayNo(d.day)}
            />
          ))}
        </div>
      </div>

      <div className="relative">
        <div
          ref={mapDivRef}
          className="h-[calc(100dvh-260px)] min-h-[320px] w-full bg-map-base"
          role="application"
          aria-label={`Day ${dayNo} 지도`}
        />
        {map && libs && (
          <RouteLabelLayer
            map={map}
            overlayViewClass={libs.OverlayView}
            latLngClass={libs.LatLng}
            labels={labels}
            blockers={markerPositions}
          />
        )}
        {(mapError || poiError || (map && items.length === 0)) && (
          <div className="pointer-events-none absolute inset-x-6 top-6">
            <p className="rounded-card border border-hairline bg-card/95 p-4 text-center text-body-sm text-text-muted">
              {mapError ?? poiError ?? '이 날에 배치된 장소가 없어요.'}
            </p>
          </div>
        )}
      </div>

      <Legend />

      <BottomSheet
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected?.place.name}
      >
        {selected && (
          <div className="flex flex-col gap-3 pb-2">
            <div className="flex gap-3">
              <PlaceThumb place={selected.place} />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body-sm text-text-muted">
                  <span className="rounded-badge bg-mute px-1.5 py-0.5 text-caption">
                    {selectedIndex + 1}번째 · {CATEGORY_LABEL[selected.place.category]}
                  </span>
                  <span className="tabular">{selected.time.slice(0, 5)}</span>
                  {selected.place.rating !== null && (
                    <span className="flex items-center gap-0.5 tabular">
                      <Star className="h-3.5 w-3.5 text-warning" strokeWidth={1.5} />
                      <span className="font-semibold text-text">{selected.place.rating}</span>
                      {selected.place.user_rating_count !== null &&
                        `(${selected.place.user_rating_count.toLocaleString('ko-KR')})`}
                    </span>
                  )}
                </div>
                {selected.place.address && (
                  <p className="text-body-sm text-text">{selected.place.address}</p>
                )}
              </div>
            </div>

            <NextLegNote itemId={selected.id} segments={segments} />

            <button
              type="button"
              onClick={() => router.push(`/places/${selected.place_id}`)}
              className="flex h-12 items-center justify-center gap-1 rounded-button bg-accent-subtle text-body font-semibold text-accent"
            >
              상세 보기
              <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
        )}
      </BottomSheet>

      <SavePlaceSheet
        open={poiDetails !== null}
        onClose={() => setPoiDetails(null)}
        details={poiDetails}
        initialCategory={poiDetails ? guessCategory(poiDetails) : 'etc'}
        saving={savePlace.isPending}
        onConfirm={onSavePoi}
      />
    </div>
  );
}

/** 대표 사진 썸네일. 사진이 없으면 정적 지도, 그마저 실패하면 카테고리 아이콘. */
function PlaceThumb({ place }: { place: ItineraryItem['place'] }) {
  const [failed, setFailed] = useState(false);
  const Icon = CATEGORY_ICON[place.category];
  const src = place.photo_ref
    ? photoUrl(place.photo_ref, 200)
    : staticMapUrl(place.lat, place.lng);

  if (failed) {
    return (
      <div className="grid h-20 w-20 flex-none place-items-center rounded-card bg-hairline text-text-muted">
        <Icon className="h-6 w-6" strokeWidth={1.5} />
      </div>
    );
  }

  return (
    <div className="relative h-20 w-20 flex-none overflow-hidden rounded-card bg-hairline">
      <Image
        src={src}
        alt={place.name}
        fill
        sizes="80px"
        className="object-cover"
        unoptimized
        onError={() => setFailed(true)}
      />
    </div>
  );
}

function NextLegNote({
  itemId,
  segments,
}: {
  itemId: string;
  segments: ReturnType<typeof useDayRoutes>['segments'];
}) {
  const seg = segments.find((s) => s.fromItem.id === itemId);
  if (!seg) return null;
  const label = seg.mode === 'transit' && hasFerry(seg.transitLines) ? '페리' : MODE_LABEL[seg.mode];
  const durationSec = seg.status === 'ready' ? seg.durationSec : null;
  return (
    <div className="flex flex-col gap-2 pt-1">
      {durationSec !== null && (
        <p className="text-body-sm text-text-muted">
          다음 장소까지 {label} {formatDuration(durationSec)}
          {seg.distanceM !== null && ` · ${formatDistance(seg.distanceM)}`}
        </p>
      )}
      {/* 지도 라벨은 첫 노선만 보여준다. 환승 전체는 여기서 확인한다. */}
      <TransitGuide steps={seg.transitSteps} estimated={seg.estimated} />
      <DirectionsLink
        from={{ lat: seg.fromItem.place.lat, lng: seg.fromItem.place.lng }}
        to={{ lat: seg.toItem.place.lat, lng: seg.toItem.place.lng }}
        mode={seg.mode}
      />
    </div>
  );
}

/** 이미 계산된 구간 정보만 쓴다 — 라벨 때문에 Routes API 를 다시 부르지 않는다. */
function labelFor(seg: DaySegment, path: google.maps.LatLng[]): RouteLabel | null {
  if (seg.status !== 'ready' || seg.durationSec === null) return null;
  const position = midpoint(path);
  if (!position) return null;
  const summary = seg.mode === 'transit' ? transitSummary(seg.transitLines) : null;
  return {
    key: seg.key,
    position,
    primary: summary?.text ?? null,
    secondary: formatDuration(seg.durationSec),
    icon: summary ? VEHICLE_ICON[summary.kind] : MODE_ICON[seg.mode],
    // 노선명이 있는 라벨이 정보량이 크다. 겹치면 이동시간이 짧아도 먼저 살린다.
    priority: seg.durationSec + (summary ? 100_000 : 0),
  };
}

/** 경로 길이의 절반에 가장 가까운 꼭짓점. 폴리라인이 촘촘해 이 정도로 충분하다. */
function midpoint(path: google.maps.LatLng[]): google.maps.LatLngLiteral | null {
  if (path.length === 0) return null;
  const cumulative = [0];
  for (let i = 1; i < path.length; i++) {
    cumulative.push(cumulative[i - 1]! + planarDistance(path[i - 1]!, path[i]!));
  }
  const half = cumulative[cumulative.length - 1]! / 2;
  let i = 0;
  while (i < cumulative.length - 1 && cumulative[i]! < half) i++;
  return path[i]!.toJSON();
}

/** 도시 규모에서는 경도를 위도로 보정한 평면 거리로 충분하다. */
function planarDistance(a: google.maps.LatLng, b: google.maps.LatLng): number {
  const dLat = b.lat() - a.lat();
  const dLng = (b.lng() - a.lng()) * Math.cos((a.lat() * Math.PI) / 180);
  return Math.hypot(dLat, dLng);
}

/** 선 스타일이 수단을 뜻한다는 걸 알려주는 최소한의 범례. */
function Legend() {
  return (
    <div className="flex items-center gap-4 px-6 py-3 text-caption text-text-muted">
      <span className="flex items-center gap-1.5">
        <span className="h-0.5 w-6 bg-accent" />
        차량
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-0.5 w-6 bg-[repeating-linear-gradient(to_right,var(--color-accent)_0_6px,transparent_6px_12px)]" />
        대중교통
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-0.5 w-6 bg-[repeating-linear-gradient(to_right,var(--color-accent)_0_2px,transparent_2px_6px)]" />
        도보
      </span>
    </div>
  );
}

// 수단별 선 스타일 (SPEC §3.4): 차량 실선 / 대중교통 점선 / 도보 짧은 점선.
function strokeFor(mode: TravelMode): google.maps.PolylineOptions {
  const strokeColor = cssVar('--color-accent');
  if (mode === 'drive') {
    return { strokeColor, strokeOpacity: 1, strokeWeight: 4, zIndex: 1 };
  }
  const dash: google.maps.Symbol = {
    path: 'M 0,-1 0,1',
    strokeColor,
    strokeOpacity: 1,
    strokeWeight: 4,
    scale: mode === 'transit' ? 3 : 1.5,
  };
  return {
    strokeOpacity: 0,
    zIndex: 1,
    icons: [{ icon: dash, offset: '0', repeat: mode === 'transit' ? '16px' : '8px' }],
  };
}

/** 구글 지도 오버레이에는 Tailwind 클래스를 쓸 수 없어 @theme 토큰 값을 직접 읽는다. */
function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}
