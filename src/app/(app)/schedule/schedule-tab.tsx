'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import { ConfirmSheet, DayChip, useConfirmSheet } from '@/components/ui';
import { SavePlaceSheet } from '@/components/places/save-place-sheet';
import { AddToItinerarySheet } from '@/components/places/add-to-itinerary-sheet';
import { ItineraryItemSheet } from '@/components/itinerary/item-sheet';
import { AddPlaceSheet } from '@/components/map/add-place-sheet';
import { DayNoteSheet } from '@/components/map/day-note-sheet';
import { DaySheet, SHEET_SNAPS, type SheetSnap } from '@/components/map/day-sheet';
import { MapFilters } from '@/components/map/map-filters';
import { PlaceActionSheet } from '@/components/map/place-action-sheet';
import { requireGoogleMapsKey } from '@/lib/env';
import { catColorToken, cssVar, dayColorToken, strokeFor } from '@/lib/map/style';
import { SAVED_PIN_SIZE, savedPinUrl } from '@/lib/map/saved-pin';
import { guessCategory, placeDetails, type PlaceDetails } from '@/lib/places/api';
import { tripDateRange, tripDays, useCurrentTrip } from '@/lib/hooks/use-current-trip';
import { useDayNotes, useUpsertDayNote } from '@/lib/hooks/use-day-notes';
import { usePlaces, useSavePlace, type PlaceCategory, type SavedPlace } from '@/lib/hooks/use-places';
import {
  useAddItineraryItem,
  useDeleteItineraryItem,
  useItinerary,
  useUpdateItineraryItem,
  type ItineraryItem,
} from '@/lib/hooks/use-itinerary';
import { useDayRoutes } from '@/lib/hooks/use-day-routes';
import { useCommentSummary } from '@/lib/hooks/use-comments';

const SYDNEY = { lat: -33.8688, lng: 151.2093 };

/** fitBounds 가 쓸 수 있는 최소 세로 여백 — 시트를 끝까지 올려도 지도가 뭉개지지 않게. */
const MIN_MAP_ROOM = 140;

type Libs = {
  Marker: typeof google.maps.Marker;
  Polyline: typeof google.maps.Polyline;
  LatLngBounds: typeof google.maps.LatLngBounds;
  SymbolPath: typeof google.maps.SymbolPath;
  Size: typeof google.maps.Size;
  Point: typeof google.maps.Point;
  encoding: typeof google.maps.geometry.encoding;
};

/** 액션 시트가 다뤄야 하는 두 종류 — 이 Day 에 배치된 장소 / 저장만 한 장소. */
type Selection =
  | { kind: 'placed'; item: ItineraryItem; index: number }
  | { kind: 'saved'; place: SavedPlace };

export function ScheduleTab({ userId }: { userId: string }) {
  const tripQ = useCurrentTrip();
  const trip = tripQ.data ?? null;
  const itineraryQ = useItinerary(trip?.id);
  const placesQ = usePlaces(trip?.id);
  const dayNotesQ = useDayNotes(trip?.id);
  const commentsQ = useCommentSummary(trip?.id);
  const savePlace = useSavePlace();
  const addItem = useAddItineraryItem();
  const updateItem = useUpdateItineraryItem();
  const deleteItem = useDeleteItineraryItem();
  const upsertNote = useUpsertDayNote();
  const { ask, confirmProps } = useConfirmSheet();
  const qc = useQueryClient();
  const router = useRouter();

  const days = trip ? tripDays(trip) : [];
  const [dayNo, setDayNo] = useState(0);
  const [snap, setSnap] = useState<SheetSnap>('mid');
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<Selection | null>(null);
  const [editingItem, setEditingItem] = useState<ItineraryItem | null>(null);
  // 편집 시트를 메모 때문에 열었는지 — 그때만 메모로 초점을 보낸다.
  const [noteTarget, setNoteTarget] = useState(false);
  // 저장 마커에서 "이 Day 에 추가" 를 눌러 시간 선택을 기다리는 장소.
  const [pendingAdd, setPendingAdd] = useState<SavedPlace | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  // 구글이 그려 주는 POI 를 누른 결과. 저장 전이라 아직 우리 장소가 아니다.
  const [poiDetails, setPoiDetails] = useState<PlaceDetails | null>(null);
  const [poiError, setPoiError] = useState<string | null>(null);

  // ---- 레이어 필터 (SPEC §3.4.1) ----
  const [showItinerary, setShowItinerary] = useState(true);
  const [activeCats, setActiveCats] = useState<Set<PlaceCategory>>(new Set());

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

  // ---- 시트가 덮지 않는 지도 높이 ----
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageH, setStageH] = useState(0);
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    setStageH(el.clientHeight);
    const ro = new ResizeObserver(() => setStageH(el.clientHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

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
        // 클래스마다 소속 라이브러리가 다르다 (Marker 는 'marker', LatLngBounds·
        // SymbolPath 는 'core'). 전역 google.maps.* 대신 반환값을 쓴다.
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
          LatLngBounds: core.LatLngBounds,
          SymbolPath: core.SymbolPath,
          Size: core.Size,
          Point: core.Point,
          encoding: geometry.encoding,
        });
        setMap(
          new maps.Map(mapDivRef.current, {
            center: SYDNEY,
            zoom: 12,
            disableDefaultUI: true,
            zoomControl: true,
            // 지도가 화면의 35% 뿐이라 기본 위치(우하단)는 시트에 가린다.
            zoomControlOptions: { position: core.ControlPosition.RIGHT_TOP },
            // 좁은 띠에서 두 손가락을 요구하면 확대·이동이 사실상 막힌다.
            gestureHandling: 'greedy',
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

  const paths = useMemo(() => {
    if (!libs) return [];
    return segments
      .filter((seg) => seg.polyline)
      .map((seg) => ({ seg, path: libs.encoding.decodePath(seg.polyline!) }));
  }, [libs, segments]);

  useEffect(() => {
    if (!map || !libs) return;

    for (const o of overlaysRef.current) o.setMap(null);
    overlaysRef.current = [];
    if (!showItinerary) return;

    const color = cssVar(dayColorToken(dayNo));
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
          fillColor: color,
          fillOpacity: 1,
          strokeColor: cssVar('--color-card'),
          strokeWeight: 2,
        },
      });
      marker.addListener('click', () => setSelected({ kind: 'placed', item: it, index: i }));
      overlaysRef.current.push(marker);
      bounds.extend(position);
    });

    for (const { seg, path } of paths) {
      const line = new libs.Polyline({ map, path, ...strokeFor(seg.mode, color) });
      overlaysRef.current.push(line);
      for (const p of path) bounds.extend(p);
    }

    if (bounds.isEmpty() || stageH === 0) return;
    // 지도는 스테이지 전체를 채우지만 아래쪽은 시트가 덮는다. 그만큼 여백을 준다.
    const covered = stageH - SHEET_SNAPS[snap] * stageH;
    map.fitBounds(bounds, {
      top: 24,
      right: 32,
      bottom: Math.min(covered + 16, Math.max(0, stageH - MIN_MAP_ROOM)),
      left: 32,
    });
    // 장소가 하나뿐이면 fitBounds 가 과도하게 확대한다.
    if (items.length === 1) map.setZoom(15);
  }, [map, libs, items, paths, dayNo, snap, stageH, showItinerary]);

  // ---- 저장 장소 레이어 ----
  // 화면 밖 마커는 만들지 않는다. 지도가 멈출 때(idle)의 뷰포트를 기준으로 다시 고른다.
  // idle 은 지도 로드 직후에도 한 번 오므로 따로 초기값을 읽지 않는다.
  const [viewBounds, setViewBounds] = useState<google.maps.LatLngBounds | null>(null);
  useEffect(() => {
    if (!map) return;
    const listener = map.addListener('idle', () => setViewBounds(map.getBounds() ?? null));
    return () => listener.remove();
  }, [map]);

  const savedVisible = useMemo(() => {
    if (activeCats.size === 0) return [];
    // "저장만 하고 아직 배치 안 한" 곳이라 어느 Day 에든 들어간 장소는 뺀다.
    const placed = new Set((itineraryQ.data ?? []).map((it) => it.place_id));
    return (placesQ.data ?? []).filter(
      (p) =>
        !placed.has(p.id) &&
        activeCats.has(p.category) &&
        (viewBounds === null || viewBounds.contains({ lat: p.lat, lng: p.lng })),
    );
  }, [placesQ.data, itineraryQ.data, activeCats, viewBounds]);

  const savedRef = useRef<google.maps.Marker[]>([]);
  useEffect(() => {
    if (!map || !libs) return;
    for (const m of savedRef.current) m.setMap(null);
    savedRef.current = savedVisible.map((p) => {
      const marker = new libs.Marker({
        map,
        position: { lat: p.lat, lng: p.lng },
        title: p.name,
        // 번호 마커(10)보다 아래. 겹치면 일정이 먼저 잡혀야 한다.
        zIndex: 5,
        icon: {
          url: savedPinUrl(p.category, cssVar(catColorToken(p.category)), cssVar('--color-card')),
          scaledSize: new libs.Size(SAVED_PIN_SIZE.w, SAVED_PIN_SIZE.h),
          anchor: new libs.Point(SAVED_PIN_SIZE.w / 2, SAVED_PIN_SIZE.h),
        },
      });
      marker.addListener('click', () => setSelected({ kind: 'saved', place: p }));
      return marker;
    });
  }, [map, libs, savedVisible]);

  function toggleCat(cat: PlaceCategory) {
    setActiveCats((prev) => {
      const next = new Set(prev);
      if (!next.delete(cat)) next.add(cat);
      return next;
    });
  }

  const dayMeta = days.find((d) => d.day === dayNo);
  const dayNote = dayNotesQ.data?.get(dayNo);

  const candidates = useMemo(() => {
    const placed = new Set(items.map((it) => it.place_id));
    return (placesQ.data ?? []).filter((p) => !placed.has(p.id));
  }, [placesQ.data, items]);

  function onSelectRow(item: ItineraryItem, index: number) {
    if (editing) {
      setNoteTarget(false);
      setEditingItem(item);
    } else {
      setSelected({ kind: 'placed', item, index });
    }
  }

  function shiftDay(delta: 1 | -1) {
    const next = dayNo + delta;
    if (days.some((d) => d.day === next)) setDayNo(next);
  }

  async function onAdd(place: SavedPlace) {
    if (!trip) return;
    setErrorMsg(null);
    try {
      await addItem.mutateAsync({
        trip_id: trip.id,
        place_id: place.id,
        day_no: dayNo,
        time: nextTime(items),
        created_by: userId,
      });
      setAddOpen(false);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '장소 추가 실패');
    }
  }

  // 저장 마커 → "이 Day 에 추가". 넣고 나면 저장 레이어에서 빠지고 번호 마커로 바뀐다.
  async function onAddPending(input: { day_no: number; time: string }) {
    if (!trip || !pendingAdd) return;
    setErrorMsg(null);
    try {
      await addItem.mutateAsync({
        trip_id: trip.id,
        place_id: pendingAdd.id,
        day_no: input.day_no,
        time: input.time,
        created_by: userId,
      });
      setPendingAdd(null);
      // 다른 Day 를 골랐다면 그 Day 로 따라간다 — 방금 넣은 곳이 보이지 않으면 헷갈린다.
      if (input.day_no !== dayNo) setDayNo(input.day_no);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '장소 추가 실패');
    }
  }

  async function onSaveNote(body: string) {
    if (!trip) return;
    setErrorMsg(null);
    try {
      await upsertNote.mutateAsync({ tripId: trip.id, dayNo, body, userId });
      setNoteOpen(false);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '메모 저장 실패');
    }
  }

  async function onSubmitEdit(input: { day_no: number; time: string; note: string }) {
    if (!editingItem || !trip) return;
    setErrorMsg(null);
    try {
      await updateItem.mutateAsync({
        id: editingItem.id,
        trip_id: trip.id,
        patch: { ...input, note: input.note.trim() || null },
      });
      setEditingItem(null);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '일정 수정 실패');
    }
  }

  async function onConfirmDelete() {
    if (!editingItem || !trip) return;
    const ok = await ask({
      title: '일정에서 뺄까요?',
      description: editingItem.place.name,
      confirmLabel: '일정에서 빼기',
    });
    if (!ok) return;
    setErrorMsg(null);
    try {
      await deleteItem.mutateAsync({ id: editingItem.id, trip_id: trip.id });
      setEditingItem(null);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '일정 삭제 실패');
    }
  }

  const note = mapError ?? poiError ?? errorMsg;

  return (
    <div className="flex h-[calc(100dvh-var(--spacing-tabbar))] flex-col overflow-hidden">
      <div className="flex-none border-b border-hairline bg-card px-5 pb-2.5 pt-3">
        <h1 className="truncate text-body-lg font-semibold text-text">{trip?.title ?? '지도'}</h1>
        {trip && <p className="text-caption text-text-muted">{tripDateRange(trip)}</p>}
        <div className="no-scrollbar -mx-5 mt-2.5 flex snap-x gap-2 overflow-x-auto scroll-px-5 px-5">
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

      <div ref={stageRef} className="relative flex-1">
        <div
          ref={mapDivRef}
          className="absolute inset-0 bg-map-base"
          role="application"
          aria-label={`Day ${dayNo} 지도`}
        />

        <div className="absolute inset-x-0 top-0">
          <MapFilters
            itinerary={showItinerary}
            onToggleItinerary={() => setShowItinerary((v) => !v)}
            cats={activeCats}
            onToggleCat={toggleCat}
          />
        </div>

        {note && (
          <div className="pointer-events-none absolute inset-x-4 top-16">
            <p className="rounded-card border border-danger-subtle-border bg-danger-subtle p-3 text-center text-body-sm text-danger-strong">
              {note}
            </p>
          </div>
        )}

        <DaySheet
          dayNo={dayNo}
          dateLabel={dayMeta?.label ?? ''}
          stageH={stageH}
          snap={snap}
          onSnapChange={setSnap}
          items={items}
          segments={segments}
          comments={commentsQ.data}
          dayNote={dayNote}
          loading={itineraryQ.isLoading}
          editing={editing}
          onToggleEditing={() => setEditing((v) => !v)}
          onSelect={onSelectRow}
          onSwipeDay={shiftDay}
          onAddPlace={() => setAddOpen(true)}
          onEditNote={() => setNoteOpen(true)}
        />
      </div>

      <PlaceActionSheet
        open={selected !== null}
        onClose={() => setSelected(null)}
        place={
          selected === null
            ? null
            : selected.kind === 'placed'
              ? selected.item.place
              : selected.place
        }
        placed={
          selected?.kind === 'placed' ? { index: selected.index, time: selected.item.time } : null
        }
        mode={selected?.kind === 'placed' ? modeAround(segments, selected.index) : null}
        onDetail={() => {
          if (!selected) return;
          const id = selected.kind === 'placed' ? selected.item.place_id : selected.place.id;
          router.push(`/places/${id}`);
        }}
        dayNo={dayNo}
        onAddToDay={
          selected?.kind === 'saved'
            ? () => {
                setPendingAdd(selected.place);
                setSelected(null);
              }
            : undefined
        }
        note={selected?.kind === 'placed' ? selected.item.note : null}
        onEditNote={
          selected?.kind === 'placed'
            ? () => {
                setNoteTarget(true);
                setEditingItem(selected.item);
                setSelected(null);
              }
            : undefined
        }
      />

      <AddToItinerarySheet
        open={pendingAdd !== null}
        onClose={() => setPendingAdd(null)}
        trip={trip}
        placeName={pendingAdd?.name ?? null}
        initialDay={dayNo}
        initialTime={nextTime(items)}
        saving={addItem.isPending}
        onConfirm={onAddPending}
      />

      <AddPlaceSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        dayNo={dayNo}
        candidates={candidates}
        saving={addItem.isPending}
        onAdd={onAdd}
      />

      <DayNoteSheet
        open={noteOpen}
        onClose={() => setNoteOpen(false)}
        dayNo={dayNo}
        dateLabel={dayMeta?.label ?? ''}
        initial={dayNote ?? ''}
        saving={upsertNote.isPending}
        onSubmit={onSaveNote}
      />

      <ItineraryItemSheet
        open={editingItem !== null}
        onClose={() => setEditingItem(null)}
        trip={trip}
        placeName={editingItem?.place.name ?? null}
        initial={{
          day_no: editingItem?.day_no ?? 0,
          time: (editingItem?.time ?? '10:00:00').slice(0, 5),
          note: editingItem?.note ?? '',
        }}
        focusNote={noteTarget}
        saving={updateItem.isPending || deleteItem.isPending}
        onSubmit={onSubmitEdit}
        onDelete={onConfirmDelete}
      />

      <SavePlaceSheet
        open={poiDetails !== null}
        onClose={() => setPoiDetails(null)}
        details={poiDetails}
        initialCategory={poiDetails ? guessCategory(poiDetails) : 'etc'}
        saving={savePlace.isPending}
        onConfirm={onSavePoi}
      />

      {/* 일정 편집 시트를 열어 둔 채 확인을 받으므로 그 위에 겹친다. */}
      <ConfirmSheet {...confirmProps} stacked />
    </div>
  );
}

/**
 * 길찾기 딥링크에 넘길 이동수단. 그 장소에서 나가는 구간을 먼저 보고,
 * 마지막 장소면 들어오는 구간을 쓴다 — 그 장소로 가는 방법이 필요한 경우다.
 */
function modeAround(segments: ReturnType<typeof useDayRoutes>['segments'], index: number) {
  return segments[index]?.mode ?? segments[index - 1]?.mode ?? null;
}

/** 새 장소는 마지막 일정 한 시간 뒤에 넣는다. 비어 있으면 오전 10시. */
function nextTime(items: ItineraryItem[]): string {
  const last = items[items.length - 1];
  if (!last) return '10:00';
  const hour = Number(last.time.slice(0, 2));
  return `${String(Math.min(23, hour + 1)).padStart(2, '0')}:${last.time.slice(3, 5)}`;
}
