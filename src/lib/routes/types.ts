/** DB enum public.travel_mode 과 1:1. */
export type TravelMode = 'drive' | 'transit' | 'walk';

export const TRAVEL_MODES: TravelMode[] = ['drive', 'transit', 'walk'];

export const MODE_LABEL: Record<TravelMode, string> = {
  drive: '차량',
  transit: '대중교통',
  walk: '도보',
};

/** Routes API 가 돌려준 대중교통 노선 요약. */
export type TransitLine = {
  /** google.maps Routes API vehicle type. FERRY / BUS / RAIL / SUBWAY / ... */
  vehicle: string;
  name: string;
};

export type TransitStop = {
  name: string;
  /** RFC3339 instant. 표시할 때 여행지 타임존으로 바꾼다 (formatTripClock). */
  time: string | null;
};

/** 한 구간의 탑승 안내. 짧게 쪼개져 오는 도보 조각은 서버에서 합쳐 둔다. */
export type TransitStep =
  | { kind: 'walk'; durationSec: number }
  | {
      kind: 'ride';
      line: TransitLine;
      /** 노선의 방면 ("Circular Quay"). */
      headsign: string | null;
      stopCount: number | null;
      from: TransitStop;
      to: TransitStop;
    };

export type SegmentRouteResult = {
  durationSec: number;
  distanceM: number;
  polyline: string | null;
  transitLines: TransitLine[];
  transitSteps: TransitStep[];
  /** 여행일의 대중교통 시간표가 아직 없어 가까운 같은 요일로 추정한 값. */
  estimated: boolean;
};

export function hasFerry(lines: TransitLine[] | null | undefined): boolean {
  return (lines ?? []).some((l) => l.vehicle === 'FERRY');
}

/** Routes API 의 vehicle type 은 20종이 넘는다. 아이콘을 고를 만큼만 묶는다. */
export type VehicleKind = 'ferry' | 'rail' | 'bus' | 'other';

export function vehicleKind(vehicle: string): VehicleKind {
  if (vehicle === 'FERRY') return 'ferry';
  if (/BUS|SHARE_TAXI/.test(vehicle)) return 'bus';
  if (/RAIL|TRAIN|SUBWAY|METRO|TRAM|MONORAIL|CABLE_CAR|FUNICULAR|GONDOLA/.test(vehicle)) {
    return 'rail';
  }
  return 'other';
}

/** 노선 번호만으로는 뭘 타는지 모른다. 기차·전철은 노선기호(T4, M1)가 명확해 생략. */
export function transitLineLabel(line: TransitLine): string {
  const kind = vehicleKind(line.vehicle);
  if (kind === 'ferry') return `페리 ${line.name}`;
  if (kind === 'bus') return `버스 ${line.name}`;
  return line.name;
}

/** 구간 한 줄 요약. 환승은 첫 노선만 쓰고 나머지는 횟수로 줄인다. */
export function transitSummary(
  lines: TransitLine[] | null | undefined,
): { kind: VehicleKind; text: string } | null {
  const first = (lines ?? [])[0];
  if (!first) return null;
  const transfers = (lines ?? []).length - 1;
  const label = transitLineLabel(first);
  return {
    kind: vehicleKind(first.vehicle),
    text: transfers > 0 ? `${label} 외 ${transfers}회 환승` : label,
  };
}

const DIRECTIONS_TRAVEL_MODE: Record<TravelMode, string> = {
  drive: 'driving',
  transit: 'transit',
  walk: 'walking',
};

/**
 * 구글맵 길찾기 딥링크.
 *
 * 실시간 운행정보는 붙이지 않는다 — 여행일이 멀어 지금은 실시간 데이터가 없고,
 * 현지에서는 구글맵 앱이 가장 정확하다. 그 앱으로 넘기는 것이 최선이다.
 */
export function directionsUrl(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
  mode: TravelMode,
): string {
  // 좌표는 number 로 타입이 보장되므로 그대로 붙인다 (쉼표를 인코딩하지 않는 쪽이
  // 구글맵 공식 예시 형태와 같다).
  const query = [
    'api=1',
    `origin=${from.lat},${from.lng}`,
    `destination=${to.lat},${to.lng}`,
    `travelmode=${DIRECTIONS_TRAVEL_MODE[mode]}`,
  ].join('&');
  return `https://www.google.com/maps/dir/?${query}`;
}

/**
 * 출발지를 비운 딥링크 — 구글맵이 현재 위치에서 길을 찾는다 (장소 상세용).
 * mode 를 주면 그 수단으로 열린다. 앞뒤 구간이 없는 장소는 생략한다.
 */
export function destinationUrl(to: { lat: number; lng: number }, mode?: TravelMode): string {
  const travelmode = mode ? `&travelmode=${DIRECTIONS_TRAVEL_MODE[mode]}` : '';
  return `https://www.google.com/maps/dir/?api=1&destination=${to.lat},${to.lng}${travelmode}`;
}

/**
 * 구글맵 **장소 정보** 딥링크 — 사진·메뉴·리뷰가 있는 그 장소의 화면이 열린다.
 * 위 두 함수(`/maps/dir/`)는 길찾기라서 목적이 다르다. 정보를 보러 넘길 때는 이쪽을 쓴다.
 * query 는 place_id 를 못 찾았을 때의 폴백이라 이름도 같이 넘겨야 한다.
 */
export function placeInfoUrl(name: string, googlePlaceId: string): string {
  const query = [
    'api=1',
    `query=${encodeURIComponent(name)}`,
    `query_place_id=${encodeURIComponent(googlePlaceId)}`,
  ].join('&');
  return `https://www.google.com/maps/search/?${query}`;
}

/** "차량 12분 · 5.4km" 의 뒷부분. */
export function formatDuration(sec: number): string {
  const min = Math.max(1, Math.round(sec / 60));
  if (min < 60) return `${min}분`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
}

export function formatDistance(m: number): string {
  if (m < 1000) return `${Math.round(m / 10) * 10}m`;
  return `${(m / 1000).toFixed(1)}km`;
}
