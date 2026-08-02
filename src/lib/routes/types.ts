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

export type SegmentRouteResult = {
  durationSec: number;
  distanceM: number;
  polyline: string | null;
  transitLines: TransitLine[];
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

/** 지도 라벨용 한 줄 요약. 환승은 첫 노선만 쓰고 나머지는 개수로 줄인다. */
export function transitSummary(
  lines: TransitLine[] | null | undefined,
): { kind: VehicleKind; text: string } | null {
  const first = (lines ?? [])[0];
  if (!first) return null;
  const kind = vehicleKind(first.vehicle);
  const name = kind === 'ferry' ? `페리 ${first.name}` : first.name;
  const rest = (lines ?? []).length - 1;
  return { kind, text: rest > 0 ? `${name} 외 ${rest}개` : name };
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
