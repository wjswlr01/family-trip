import type { OpeningHours } from '@/lib/places/types';
import { TRIP_TIME_ZONE } from '@/lib/routes/time';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/**
 * weekdayDescriptions 안에서 "오늘" 이 몇 번째인지.
 * 배열은 월요일부터 시작하고, 영업시간은 현지 시각이므로 여행지 타임존으로 판정한다.
 */
export function todayWeekdayIndex(now: Date = new Date()): number {
  const label = new Intl.DateTimeFormat('en-US', {
    timeZone: TRIP_TIME_ZONE,
    weekday: 'short',
  }).format(now);
  const i = WEEKDAYS.indexOf(label);
  return i < 0 ? 0 : i;
}

/**
 * 오늘 줄에서 요일 접두사("월요일: ")를 떼어 낸 영업시간.
 *
 * currentOpeningHours.openNow 는 조회 시점의 스냅샷이라 저장하는 순간 거짓말이 된다.
 * 대신 요일별 문구에서 휴무 여부만 뽑아 쓴다.
 */
export function todayHours(
  hours: OpeningHours,
  now: Date = new Date(),
): { text: string; closed: boolean } | null {
  const line = hours.weekdayDescriptions[todayWeekdayIndex(now)];
  if (!line) return null;
  const sep = line.indexOf(': ');
  const text = sep >= 0 ? line.slice(sep + 2) : line;
  return { text, closed: /휴무|closed/i.test(text) };
}
