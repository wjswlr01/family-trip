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
};

export type CategorySummary = {
  category: BudgetCategory;
  rows: BudgetRow[];
  totalAud: number;
  pendingCount: number;
};

export type BudgetSummary = {
  categories: CategorySummary[];
  totalAud: number;
  perPersonAud: number;
  pendingCount: number;
};

/** 예약함 금액과 직접 적은 예상 비용을 한 목록으로 합친다. */
export function buildBudget(
  bookings: Booking[],
  items: BudgetItem[],
  krwPerAud: number,
  memberCount: number,
): BudgetSummary {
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
        dayNo: null,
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
      }),
    ),
  ];

  const categories = BUDGET_CATEGORIES.map((category) => {
    const catRows = rows.filter((r) => r.category === category);
    return {
      category,
      rows: catRows,
      totalAud: catRows.reduce(
        (sum, r) => sum + (r.amount === null ? 0 : toAud(r.amount, r.currency, krwPerAud)),
        0,
      ),
      pendingCount: catRows.filter((r) => r.amount === null).length,
    };
  }).filter((c) => c.rows.length > 0);

  const totalAud = categories.reduce((sum, c) => sum + c.totalAud, 0);

  return {
    categories,
    totalAud,
    perPersonAud: memberCount > 0 ? totalAud / memberCount : 0,
    pendingCount: categories.reduce((sum, c) => sum + c.pendingCount, 0),
  };
}
