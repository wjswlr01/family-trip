import type { Booking } from '@/lib/hooks/use-bookings';
import { bookingWallClockMs } from './time';
import type { TravelMode } from './types';

export type RentcarSpan = { startMs: number; endMs: number };

/**
 * 렌트카 예약 → 벽시계 기간 목록.
 * end_at 이 없는 예약은 기간을 특정할 수 없으므로 제외한다 (반납 시각을 모르면
 * 남은 일정 전체가 DRIVE 로 잘못 판정된다). 사용자는 구간별 토글로 덮을 수 있다.
 */
export function rentcarSpans(bookings: Booking[] | undefined): RentcarSpan[] {
  return (bookings ?? [])
    .filter((b) => b.type === 'rentcar' && b.end_at)
    .map((b) => ({
      startMs: bookingWallClockMs(b.start_at),
      endMs: bookingWallClockMs(b.end_at!),
    }));
}

/**
 * 이동수단 자동 판정 (SPEC §3.4).
 * 출발 시각이 렌트카 기간 안이면 DRIVE, 아니면 TRANSIT.
 * 렌트카 예약이 아직 없어도 정상 동작한다 — 전부 TRANSIT 이 되고,
 * 나중에 예약이 등록되면 해당 기간 구간이 자동으로 DRIVE 로 재판정된다.
 */
export function autoMode(departWallMs: number, spans: RentcarSpan[]): TravelMode {
  const covered = spans.some((s) => departWallMs >= s.startMs && departWallMs <= s.endMs);
  return covered ? 'drive' : 'transit';
}
