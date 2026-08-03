'use client';

import Link from 'next/link';
import { ChevronRight, Wallet } from 'lucide-react';
import { buildBudget } from '@/lib/budget';
import { useBookings } from '@/lib/hooks/use-bookings';
import { useBudgetItems } from '@/lib/hooks/use-budget-items';
import { tripDays, useCurrentTrip } from '@/lib/hooks/use-current-trip';
import { useTripDayMembers } from '@/lib/hooks/use-trip-day-members';
import { formatKrw } from '@/lib/money';

/**
 * 예산 요약 한 줄. 탭은 4개 고정이라 여기서 /budget 으로 들어간다.
 * 총액과 1인당만 보여 주고 카테고리·미정 건수 같은 내역은 예산 화면에서 본다.
 */
export function BudgetSection() {
  const tripQ = useCurrentTrip();
  const trip = tripQ.data ?? null;
  const bookingsQ = useBookings(trip?.id);
  const itemsQ = useBudgetItems(trip?.id);
  const dayMembersQ = useTripDayMembers(trip?.id);

  if (!trip) return null;

  const budget = buildBudget({
    bookings: bookingsQ.data ?? [],
    items: itemsQ.data ?? [],
    krwPerAud: trip.krw_per_aud,
    memberCount: trip.member_count,
    dayMembers: dayMembersQ.data ?? new Map(),
    days: tripDays(trip),
    startDate: trip.start_date,
  });

  return (
    <section className="px-6">
      <Link
        href="/budget"
        className="flex items-center gap-3 rounded-card border border-hairline bg-card p-4"
      >
        <div className="grid h-9 w-9 flex-none place-items-center rounded-card bg-mute text-text">
          <Wallet className="h-4.5 w-4.5" strokeWidth={1.5} />
        </div>
        <span className="flex-none text-body font-semibold text-text">예산</span>
        <span className="min-w-0 flex-1 truncate text-right text-body font-semibold tabular text-text">
          {formatKrw(budget.totalAud * trip.krw_per_aud)}
          <span className="ml-1.5 text-body-sm font-normal text-text-muted">
            1인당 {formatKrw(budget.perPersonAud * trip.krw_per_aud)}
          </span>
        </span>
        <ChevronRight className="h-5 w-5 flex-none text-text-muted" strokeWidth={1.5} />
      </Link>
    </section>
  );
}
