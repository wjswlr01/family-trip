import type { BookingType } from '@/components/ui';
import type { BudgetCategory, BudgetItem } from '@/lib/hooks/use-budget-items';
import type { Booking } from '@/lib/hooks/use-bookings';
import { toAud, type Currency } from '@/lib/money';

export const BUDGET_CATEGORIES: BudgetCategory[] = [
  'flight',
  'stay',
  'tour',
  'food',
  'transport',
  'shopping',
  'etc',
];

const BOOKING_CATEGORY: Record<BookingType, BudgetCategory> = {
  flight: 'flight',
  hotel: 'stay',
  airbnb: 'stay',
  tour: 'tour',
  rentcar: 'transport',
};

export type BudgetRow = {
  id: string;
  /** booking 행은 탭하면 예약함으로 돌아간다. */
  source: 'booking' | 'item';
  category: BudgetCategory;
  title: string;
  /** null = 아직 예약 전(미정). 합계에서 빠진다. */
  amount: number | null;
  currency: Currency;
  note: string | null;
  dayNo: number | null;
  /** 숙소처럼 여러 날에 걸친 예약의 박수. 하루짜리면 null. */
  nights: number | null;
};

export type CategorySummary = {
  category: BudgetCategory;
  rows: BudgetRow[];
  totalAud: number;
  pendingCount: number;
};

export type DayGroup = {
  /** null = "기간 전체" — 항공권처럼 특정 일차에 귀속되지 않는 비용. */
  dayNo: number | null;
  /** "12.23 화" 같은 날짜. 기간 전체 묶음은 빈 문자열. */
  dateLabel: string;
  rows: BudgetRow[];
  totalAud: number;
  pendingCount: number;
  /** 그 날 함께한 인원. 기간 전체 묶음은 여행 중 최대 인원. */
  memberCount: number;
  perPersonAud: number;
};

export type BudgetSummary = {
  categories: CategorySummary[];
  days: DayGroup[];
  totalAud: number;
  /** 일자별 인원을 반영한 1인당 합계 (각 날의 비용을 그 날 인원으로 나눈 합). */
  perPersonAud: number;
  pendingCount: number;
  /** 기간 전체 항목의 1인당 기준 — 여행 중 가장 많았던 인원. */
  maxMemberCount: number;
  /** 기본 인원과 다른 날이 하나라도 있는지 (화면에 계산 기준을 밝히려고). */
  hasDayMemberOverride: boolean;
};

export type BudgetInput = {
  bookings: Booking[];
  items: BudgetItem[];
  krwPerAud: number;
  /** 기본 인원. dayMembers 에 값이 없는 날에 쓴다. */
  memberCount: number;
  /** day_no → 그 날의 인원. 기본 인원과 다른 날만 들어 있다. */
  dayMembers: Map<number, number>;
  days: { day: number; label: string }[];
  /** trips.start_date (YYYY-MM-DD) — 예약 시각을 Day 번호로 바꾸는 기준. */
  startDate: string;
};

/** 예약함 금액과 직접 적은 예상 비용을 한 목록으로 합친다. */
export function buildBudget(input: BudgetInput): BudgetSummary {
  const { bookings, items, krwPerAud, memberCount, dayMembers, days, startDate } = input;
  const lastDay = days.length > 0 ? days[days.length - 1]!.day : 0;

  const rows: BudgetRow[] = [
    ...bookings.map(
      (b): BudgetRow => ({
        id: b.id,
        source: 'booking',
        category: BOOKING_CATEGORY[b.type],
        title: b.title,
        amount: b.amount,
        currency: b.currency,
        note: b.amount_note,
        dayNo: bookingDayNo(b, startDate, lastDay),
        nights: bookingNights(b, startDate),
      }),
    ),
    ...items.map(
      (it): BudgetRow => ({
        id: it.id,
        source: 'item',
        category: it.category,
        title: it.title,
        amount: it.amount,
        currency: it.currency,
        note: it.memo,
        dayNo: it.day_no,
        nights: null,
      }),
    ),
  ];

  const sumAud = (list: BudgetRow[]) =>
    list.reduce(
      (sum, r) => sum + (r.amount === null ? 0 : toAud(r.amount, r.currency, krwPerAud)),
      0,
    );
  const pending = (list: BudgetRow[]) => list.filter((r) => r.amount === null).length;

  const categories = BUDGET_CATEGORIES.map((category) => {
    const catRows = rows.filter((r) => r.category === category);
    return {
      category,
      rows: catRows,
      totalAud: sumAud(catRows),
      pendingCount: pending(catRows),
    };
  }).filter((c) => c.rows.length > 0);

  const membersOf = (dayNo: number) => dayMembers.get(dayNo) ?? memberCount;
  // 기간 전체 비용은 가장 많았던 인원으로 나눈다 — 항공권처럼 인원수만큼 산 비용이라
  // 적은 인원으로 나누면 1인당이 부풀려진다.
  const maxMemberCount = days.reduce((max, d) => Math.max(max, membersOf(d.day)), memberCount);

  const dayGroups: DayGroup[] = days.map((d) => {
    const dayRows = rows.filter((r) => r.dayNo === d.day);
    const totalAud = sumAud(dayRows);
    const count = membersOf(d.day);
    return {
      dayNo: d.day,
      dateLabel: d.label,
      rows: dayRows,
      totalAud,
      pendingCount: pending(dayRows),
      memberCount: count,
      perPersonAud: count > 0 ? totalAud / count : 0,
    };
  });

  const wholeRows = rows.filter((r) => r.dayNo === null);
  const wholeTotalAud = sumAud(wholeRows);
  const whole: DayGroup = {
    dayNo: null,
    dateLabel: '',
    rows: wholeRows,
    totalAud: wholeTotalAud,
    pendingCount: pending(wholeRows),
    memberCount: maxMemberCount,
    perPersonAud: maxMemberCount > 0 ? wholeTotalAud / maxMemberCount : 0,
  };

  const groups = wholeRows.length > 0 ? [...dayGroups, whole] : dayGroups;

  return {
    categories,
    days: groups,
    totalAud: sumAud(rows),
    perPersonAud: groups.reduce((sum, g) => sum + g.perPersonAud, 0),
    pendingCount: pending(rows),
    maxMemberCount,
    hasDayMemberOverride: days.some((d) => dayMembers.has(d.day)),
  };
}

/**
 * 예약의 Day 번호. 시작 시각의 "현지 벽시계 날짜" 를 기준으로 한다
 * (start_at 은 timestamptz 지만 항상 UTC 오프셋으로 현지 시각을 담는다 —
 *  근거: use-bookings.ts 하단 주석).
 *
 * 항공권은 출발편·귀국편 모두 여행 전체를 위한 비용이라 특정 일차에 몰아넣지 않는다.
 * 여행 기간을 벗어난 예약도 기간 전체로 둔다.
 */
function bookingDayNo(b: Booking, startDate: string, lastDay: number): number | null {
  if (b.type === 'flight') return null;
  const n = wallClockDayNo(b.start_at, startDate);
  if (n === null || n < 0 || n > lastDay) return null;
  return n;
}

/** 숙소처럼 체크인–체크아웃이 있는 예약의 박수. */
function bookingNights(b: Booking, startDate: string): number | null {
  if (!b.end_at) return null;
  const from = wallClockDayNo(b.start_at, startDate);
  const to = wallClockDayNo(b.end_at, startDate);
  if (from === null || to === null) return null;
  return to - from > 0 ? to - from : null;
}

function wallClockDayNo(iso: string, startDate: string): number | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const [y, m, day] = startDate.split('-').map(Number);
  const start = Date.UTC(y!, (m ?? 1) - 1, day ?? 1);
  const at = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return Math.round((at - start) / 86_400_000);
}
