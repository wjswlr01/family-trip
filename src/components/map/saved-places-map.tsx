'use client';

import { useEffect, useRef, useState } from 'react';
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import { requireGoogleMapsKey } from '@/lib/env';
import { catColorToken, cssVar } from '@/lib/map/style';
import { SAVED_PIN_SIZE, savedPinUrl } from '@/lib/map/saved-pin';
import type { SavedPlace } from '@/lib/hooks/use-places';

const SYDNEY = { lat: -33.8688, lng: 151.2093 };

type Libs = {
  Marker: typeof google.maps.Marker;
  LatLngBounds: typeof google.maps.LatLngBounds;
  Size: typeof google.maps.Size;
  Point: typeof google.maps.Point;
};

type Props = {
  places: SavedPlace[];
  /** 마커를 탭했을 때 — 저장 탭은 그 장소 카드로 데려간다. */
  onSelect: (place: SavedPlace) => void;
};

/**
 * 저장한 장소만 뿌리는 지도. 핀은 지도 탭의 저장 레이어(savedPinUrl)를 그대로 쓴다.
 * 넘겨받은 목록에 fitBounds 하므로 화면 밖 마커가 생기지 않아 별도 컬링이 필요 없다.
 */
export function SavedPlacesMap({ places, onSelect }: Props) {
  const divRef = useRef<HTMLDivElement | null>(null);
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [libs, setLibs] = useState<Libs | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 마커를 다시 만들지 않으려고 최신 콜백만 갈아 끼운다.
  const selectRef = useRef(onSelect);
  useEffect(() => {
    selectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setOptions({ key: requireGoogleMapsKey(), v: 'weekly', language: 'ko', region: 'AU' });
        const [maps, marker, core] = await Promise.all([
          importLibrary('maps'),
          importLibrary('marker'),
          importLibrary('core'),
        ]);
        if (cancelled || !divRef.current) return;
        setLibs({
          Marker: marker.Marker,
          LatLngBounds: core.LatLngBounds,
          Size: core.Size,
          Point: core.Point,
        });
        setMap(
          new maps.Map(divRef.current, {
            center: SYDNEY,
            zoom: 12,
            disableDefaultUI: true,
            zoomControl: true,
            zoomControlOptions: { position: core.ControlPosition.RIGHT_TOP },
            gestureHandling: 'greedy',
          }),
        );
      } catch (e) {
        setError(e instanceof Error ? e.message : '지도를 불러오지 못했습니다');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const markersRef = useRef<google.maps.Marker[]>([]);
  useEffect(() => {
    if (!map || !libs) return;
    for (const m of markersRef.current) m.setMap(null);
    markersRef.current = places.map((p) => {
      const marker = new libs.Marker({
        map,
        position: { lat: p.lat, lng: p.lng },
        title: p.name,
        icon: {
          url: savedPinUrl(p.category, cssVar(catColorToken(p.category)), cssVar('--color-card')),
          scaledSize: new libs.Size(SAVED_PIN_SIZE.w, SAVED_PIN_SIZE.h),
          anchor: new libs.Point(SAVED_PIN_SIZE.w / 2, SAVED_PIN_SIZE.h),
        },
      });
      marker.addListener('click', () => selectRef.current(p));
      return marker;
    });

    if (places.length === 0) return;
    const bounds = new libs.LatLngBounds();
    for (const p of places) bounds.extend({ lat: p.lat, lng: p.lng });
    map.fitBounds(bounds, { top: 32, right: 32, bottom: 32, left: 32 });
    // 한 곳뿐이면 fitBounds 가 건물 단위까지 확대한다.
    if (places.length === 1) map.setZoom(15);
  }, [map, libs, places]);

  // 높이는 부모가 정한다 (저장 탭은 지도 모드에서만 화면을 꽉 채운다).
  return (
    <div className="relative flex-1 bg-map-base">
      <div
        ref={divRef}
        className="absolute inset-0"
        role="application"
        aria-label="저장한 장소 지도"
      />
      {error && (
        <p className="absolute inset-x-4 top-4 rounded-card border border-danger-subtle-border bg-danger-subtle p-3 text-center text-body-sm text-danger-strong">
          {error}
        </p>
      )}
    </div>
  );
}
