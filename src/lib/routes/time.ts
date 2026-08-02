// 시각 규칙 (SPEC §3.2 와 0004 시드 주석):
//   itinerary_items."time" 은 타임존 없는 벽시계 시각이고,
//   bookings.start_at/end_at 은 timestamptz 지만 UTC 오프셋(+00)에 벽시계 값을 담는다.
//
// 따라서 "출발 시각이 렌트카 예약 기간 안인가?" 판정은 양쪽 모두 벽시계 공간에서
// 비교하면 타임존이 개입할 여지가 없다 (wallClockMs / bookingWallClockMs).
//
// 반면 Routes API 의 departureTime 은 진짜 순간(instant)을 요구하므로 —
// 대중교통 시간표·교통량이 여기에 달려 있다 — 벽시계를 여행지 타임존으로
// 해석해 UTC 로 변환한다 (wallClockToInstant).

/** 여행지 타임존. trips 에 컬럼이 없어 상수로 둔다 (이 앱은 시드니 여행 전용). */
export const TRIP_TIME_ZONE = 'Australia/Sydney';

/** trip 시작일 + dayNo → "YYYY-MM-DD". */
export function dayDateISO(tripStartDate: string, dayNo: number): string {
  const [y, m, d] = tripStartDate.split('-').map(Number);
  const t = Date.UTC(y!, (m ?? 1) - 1, d ?? 1) + dayNo * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

/** "YYYY-MM-DD" + "HH:mm[:ss]" → 벽시계를 UTC 로 읽은 epoch ms. 비교 전용. */
export function wallClockMs(dateISO: string, time: string): number {
  const [y, m, d] = dateISO.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return Date.UTC(y!, (m ?? 1) - 1, d ?? 1, hh ?? 0, mm ?? 0);
}

/** bookings.start_at/end_at (UTC 오프셋에 벽시계) → 같은 공간의 epoch ms. */
export function bookingWallClockMs(iso: string): number {
  return new Date(iso).getTime();
}

/** 벽시계를 여행지 타임존으로 해석해 실제 instant 로 변환. */
export function wallClockToInstant(dateISO: string, time: string, timeZone = TRIP_TIME_ZONE): Date {
  const naive = wallClockMs(dateISO, time);
  // 오프셋은 그 순간의 DST 에 따라 달라지므로 한 번 보정한 뒤 다시 확인한다.
  let instant = naive - tzOffsetMs(new Date(naive), timeZone);
  instant = naive - tzOffsetMs(new Date(instant), timeZone);
  return new Date(instant);
}

/** RFC3339 instant → 여행지 기준 "09:12". Routes API 가 준 시각을 그대로 쓴다. */
export function formatTripClock(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: TRIP_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso));
}

/** timeZone 이 주어진 instant 에서 UTC 보다 얼마나 앞서는지 (ms). */
function tzOffsetMs(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant);

  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? '0');
  // hourCycle 에 따라 자정이 24 로 나오는 구현이 있다.
  const hour = get('hour') % 24;
  const asUTC = Date.UTC(get('year'), get('month') - 1, get('day'), hour, get('minute'), get('second'));
  return asUTC - Math.floor(instant.getTime() / 1000) * 1000;
}
