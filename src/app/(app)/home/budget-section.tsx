'use client';

import Link from 'next/link';
import { ChevronRight, Wallet } from 'lucide-react';
import { buildBudget } from '@/lib/budget';
import { useBookings } from '@/lib/hooks/use-bookings';
import { useBudgetItems } from '@/lib/hooks/use-budget-items';
import { useCurrentTrip } from '@/lib/hooks/use-current-trip';
import { formatAud, formatKrw } from '@/lib/money';

/** 하단 탭은 4개 고정이라 예산은 홈의 요약 카드에서 /budget 으로 들어간다. */
export function BudgetSection() {
  const tripQ = useCurrentTrip();
  const trip = tripQ.data ?? null;
  const bookingsQ = useBookings(trip?.id);
  const itemsQ = useBudgetItems(trip?.id);

  if (!trip) return null;

  const rate = trip.krw_per_aud;
  const budget = buildBudget(bookingsQ.data ?? [], itemsQ.data ?? [], rate, trip.member_count);

  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-h3 font-semibold text-text">예산</h2>
      <Link
        href="/budget"
        className="flex items-center gap-3 rounded-card border border-hairline bg-card p-4"
      >
        <div className="grid h-11 w-11 flex-none place-items-center rounded-card bg-mute text-text">
          <Wallet className="h-5 w-5" strokeWidth={1.5} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-body-lg font-semibold tabular text-text">
            {formatAud(budget.totalAud)}
            <span className="ml-1.5 text-body-sm font-normal text-text-muted">
              {formatKrw(budget.totalAud * rate)}
            </span>
          </div>
          <div className="text-body-sm text-text-muted">
            1인당 {formatAud(budget.perPersonAud)}
            {budget.pendingCount > 0 && ` · 미정 ${budget.pendingCount}건`}
          </div>
        </div>
        <ChevronRight className="h-5 w-5 flex-none text-text-muted" strokeWidth={1.5} />
      </Link>
    </section>
  );
}
