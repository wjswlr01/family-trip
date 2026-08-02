'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import { Star } from 'lucide-react';
import { BottomSheet, DayChip } from '@/components/ui';
import { requireGoogleMapsKey } from '@/lib/env';
import { tripDays, useCurrentTrip } from '@/lib/hooks/use-current-trip';
import { useItinerary, type ItineraryItem } from '@/lib/hooks/use-itinerary';
import { useDayRoutes } from '@/lib/hooks/use-day-routes';
import {
  formatDistance,
  formatDuration,
  hasFerry,
  MODE_LABEL,
  type TravelMode,
} from '@/lib/routes/types';

const SYDNEY = { lat: -33.8688, lng: 151.2093 };
const CATEGORY_LABEL = { food: '맛집', cafe: '카페', sight: '명소', etc: '기타' };

type Libs = {
  Marker: typeof google.maps.Marker;
  Polyline: typeof google.maps.Polyline;
  LatLngBounds: typeof google.maps.LatLngBounds;
  SymbolPath: typeof google.maps.SymbolPath;
  encoding: typeof google.maps.geometry.encoding;
};

export function MapTab() {
  const tripQ = useCurrentTrip();
  const trip = tripQ.data ?? null;
  const itineraryQ = useItinerary(trip?.id);

  const days = trip ? tripDays(trip) : [];
  const [dayNo, setDayNo] = useState(0);
  const [selected, setSelected] = useState<ItineraryItem | null>(null);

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
  const mapRef = useRef<google.maps.Map | null>(null);
  const libsRef = useRef<Libs | null>(null);
  const [mapReady, setMapReady] = useState(false);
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
        // 클래스마다 소속 라이브러리가 다르다 (Marker 는 'marker', LatLngBounds·
        // SymbolPath 는 'core'). 전역 google.maps.* 대신 반환값을 그대로 쓴다.
        const [maps, marker, core, geometry] = await Promise.all([
          importLibrary('maps'),
          importLibrary('marker'),
          importLibrary('core'),
          importLibrary('geometry'),
        ]);
        if (cancelled || !mapDivRef.current) return;
        libsRef.current = {
          Marker: marker.Marker,
          Polyline: maps.Polyline,
          LatLngBounds: core.LatLngBounds,
          SymbolPath: core.SymbolPath,
          encoding: geometry.encoding,
        };
        mapRef.current = new maps.Map(mapDivRef.current, {
          center: SYDNEY,
          zoom: 12,
          disableDefaultUI: true,
          zoomControl: true,
          clickableIcons: false,
        });
        setMapReady(true);
      } catch (e) {
        setMapError(e instanceof Error ? e.message : '지도를 불러오지 못했습니다');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // ---- 마커 · 폴리라인 ----
  const overlaysRef = useRef<{ setMap: (m: google.maps.Map | null) => void }[]>([]);

  useEffect(() => {
    const map = mapRef.current;
    const libs = libsRef.current;
    if (!mapReady || !map || !libs) return;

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
        label: { text: String(i + 1), color: '#FFFFFF', fontSize: '12px', fontWeight: '600' },
        icon: {
          path: libs.SymbolPath.CIRCLE,
          scale: 13,
          fillColor: cssVar('--color-accent'),
          fillOpacity: 1,
          strokeColor: '#FFFFFF',
          strokeWeight: 2,
        },
      });
      marker.addListener('click', () => setSelected(it));
      overlaysRef.current.push(marker);
      bounds.extend(position);
    });

    for (const seg of segments) {
      if (!seg.polyline) continue;
      const path = libs.encoding.decodePath(seg.polyline);
      const line = new libs.Polyline({ map, path, ...strokeFor(seg.mode) });
      overlaysRef.current.push(line);
      for (const p of path) bounds.extend(p);
    }

    if (!bounds.isEmpty()) {
      map.fitBounds(bounds, 56);
      // 장소가 하나뿐이면 fitBounds 가 과도하게 확대한다.
      if (items.length === 1) map.setZoom(15);
    }
  }, [mapReady, items, segments]);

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
        {(mapError || (mapReady && items.length === 0)) && (
          <div className="pointer-events-none absolute inset-x-6 top-6">
            <p className="rounded-card border border-hairline bg-card/95 p-4 text-center text-body-sm text-text-muted">
              {mapError ?? '이 날에 배치된 장소가 없어요.'}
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
          <div className="flex flex-col gap-2 pb-2">
            <div className="flex items-center gap-2 text-body-sm text-text-muted">
              <span className="rounded-badge bg-mute px-1.5 py-0.5 text-caption">
                {selectedIndex + 1}번째 · {CATEGORY_LABEL[selected.place.category]}
              </span>
              <span className="tabular">{selected.time.slice(0, 5)}</span>
              {selected.place.rating !== null && (
                <span className="flex items-center gap-0.5 tabular">
                  <Star className="h-3.5 w-3.5" strokeWidth={1.5} />
                  {selected.place.rating}
                </span>
              )}
            </div>
            {selected.place.address && (
              <p className="text-body text-text">{selected.place.address}</p>
            )}
            <NextLegNote itemId={selected.id} segments={segments} />
          </div>
        )}
      </BottomSheet>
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
  if (!seg || seg.status !== 'ready' || seg.durationSec === null) return null;
  const label = seg.mode === 'transit' && hasFerry(seg.transitLines) ? '페리' : MODE_LABEL[seg.mode];
  return (
    <p className="text-body-sm text-text-muted">
      다음 장소까지 {label} {formatDuration(seg.durationSec)}
      {seg.distanceM !== null && ` · ${formatDistance(seg.distanceM)}`}
    </p>
  );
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

/** 캔버스 API 에는 Tailwind 클래스를 쓸 수 없어 토큰 값을 직접 읽는다. */
function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#378ADD';
}
