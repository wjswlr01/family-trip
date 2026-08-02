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
