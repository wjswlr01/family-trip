'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import { ChevronLeft } from 'lucide-react';
import { buildBudget } from '@/lib/budget';
import { useBookings } from '@/lib/hooks/use-bookings';
import type { CommentAuthor } from '@/lib/hooks/use-comments';
import {
  useBudgetItems,
  useCreateBudgetItem,
  useDeleteBudgetItem,
  useUpdateBudgetItem,
} from '@/lib/hooks/use-budget-items';
import {
  useContributions,
  useCreateContribution,
  useDeleteContribution,
  useUpdateContribution,
} from '@/lib/hooks/use-contributions';
import {
  useCreateExpense,
  useDeleteExpense,
  useExpenses,
  useUpdateExpense,
} from '@/lib/hooks/use-expenses';
import { tripDays, useCurrentTrip, useUpdateTrip } from '@/lib/hooks/use-current-trip';
import { useTripDayMembers } from '@/lib/hooks/use-trip-day-members';
import { summarizeLedger } from '@/lib/ledger';
import { formatKrw } from '@/lib/money';
import { ContributionTab } from './contribution-tab';
import { ExpenseTab } from './expense-tab';
import { PlanTab } from './plan-tab';
import { StatsTab } from './stats-tab';

type Tab = 'plan' | 'contribution' | 'expense' | 'stats';

export function BudgetView({
  userId,
  members,
}: {
  userId: string;
  members: CommentAuthor[];
}) {
  const router = useRouter();
  const tripQ = useCurrentTrip();
  const trip = tripQ.data ?? null;
  const bookingsQ = useBookings(trip?.id);
  const itemsQ = useBudgetItems(trip?.id);
  const contributionsQ = useContributions(trip?.id);
  const expensesQ = useExpenses(trip?.id);
  const dayMembersQ = useTripDayMembers(trip?.id);
  const updateTrip = useUpdateTrip();
  const createItem = useCreateBudgetItem();
  const updateItem = useUpdateBudgetItem();
  const deleteItem = useDeleteBudgetItem();
  const createContribution = useCreateContribution();
  const updateContribution = useUpdateContribution();
  const deleteContribution = useDeleteContribution();
  const createExpense = useCreateExpense();
  const updateExpense = useUpdateExpense();
  const deleteExpense = useDeleteExpense();

  const [tab, setTab] = useState<Tab>('plan');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rateDraft, setRateDraft] = useState<string | null>(null);
  const rate =
    rateDraft !== null && Number(rateDraft) > 0 ? Number(rateDraft) : (trip?.krw_per_aud ?? 0);

  const items = itemsQ.data ?? [];
  const contributions = contributionsQ.data ?? [];
  const expenses = expensesQ.data ?? [];
  const days = trip ? tripDays(trip) : [];
  const budget = buildBudget({
    bookings: bookingsQ.data ?? [],
    items,
    krwPerAud: rate,
    memberCount: trip?.member_count ?? 1,
    dayMembers: dayMembersQ.data ?? new Map(),
    days,
    startDate: trip?.start_date ?? '',
  });
  const ledger = summarizeLedger(contributions, expenses, rate);
  const targetPerPersonAud =
    trip && trip.member_count > 0 ? budget.totalAud / trip.member_count : 0;

  const loading =
    tripQ.isLoading ||
    bookingsQ.isLoading ||
    itemsQ.isLoading ||
    contributionsQ.isLoading ||
    expensesQ.isLoading;

  async function commitRate() {
    if (!trip || rateDraft === null) return;
    const next = Number(rateDraft);
    setRateDraft(null);
    if (!Number.isFinite(next) || next <= 0 || next === trip.krw_per_aud) return;
    setErrorMsg(null);
    try {
      await updateTrip.mutateAsync({ id: trip.id, patch: { krw_per_aud: next } });
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '환율 저장에 실패했습니다.');
    }
  }

  return (
    <div className="flex flex-col pb-[calc(var(--spacing-tabbar)+24px)]">
      <header className="sticky top-0 z-20 flex items-center gap-1 border-b border-hairline bg-card px-2 py-2">
        <button
          type="button"
          onClick={() => router.back()}
          aria-label="뒤로"
          className="grid h-11 w-11 flex-none place-items-center rounded-button text-text"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={1.5} />
        </button>
        <h1 className="min-w-0 flex-1 truncate pr-3 text-body-lg font-semibold text-text">예산</h1>
      </header>

      {!trip && !tripQ.isLoading ? (
        <Empty>아직 여행이 없어요.</Empty>
      ) : loading || !trip ? (
        <Empty>불러오는 중…</Empty>
      ) : (
        <>
          {/* 회계 요약 3장 — 모인 돈 · 쓴 돈 · 남은 돈 */}
          <section className="mx-6 mt-5 grid grid-cols-3 gap-2">
            <SummaryCard label="모인 돈" amount={ledger.incomeAud * rate} tone="accent" />
            <SummaryCard label="쓴 돈" amount={ledger.poolExpenseAud * rate} tone="text" />
            <SummaryCard
              label="남은 돈"
              amount={ledger.balanceAud * rate}
              tone={ledger.balanceAud < 0 ? 'danger' : 'accent'}
            />
          </section>
          {ledger.personalExpenseCount > 0 && (
            <p className="mx-6 mt-2 rounded-button bg-warning-subtle px-3 py-2 text-body-sm text-warning-strong">
              개인 카드 결제 {ledger.personalExpenseCount}건 ·{' '}
              {formatKrw(ledger.personalExpenseAud * rate)} 정산 필요
            </p>
          )}

          <section className="mx-6 mt-3 flex items-center gap-3 rounded-card border border-hairline bg-card p-4">
            <div className="min-w-0 flex-1">
              <div className="text-body font-semibold text-text">환율</div>
              <div className="text-body-sm text-text-muted">A$1 을 몇 원으로 볼지 정하세요</div>
            </div>
            <input
              type="number"
              inputMode="decimal"
              aria-label="A$1 당 원화"
              value={rateDraft ?? String(trip.krw_per_aud)}
              onChange={(e) => setRateDraft(e.target.value)}
              onBlur={commitRate}
              className="h-11 w-24 flex-none rounded-button border border-hairline bg-card px-3 text-right text-body tabular text-text outline-none focus:border-accent"
            />
            <span className="flex-none text-body text-text-muted">원</span>
          </section>

          <div className="mx-6 mt-4 flex gap-1 rounded-button bg-mute p-1">
            <TabButton active={tab === 'plan'} onClick={() => setTab('plan')}>
              계획
            </TabButton>
            <TabButton active={tab === 'contribution'} onClick={() => setTab('contribution')}>
              각출
            </TabButton>
            <TabButton active={tab === 'expense'} onClick={() => setTab('expense')}>
              지출
            </TabButton>
            <TabButton active={tab === 'stats'} onClick={() => setTab('stats')}>
              통계
            </TabButton>
          </div>

          {errorMsg && (
            <p className="mx-6 mt-3 rounded-button bg-danger-subtle px-3 py-2 text-body-sm text-danger-strong">
              {errorMsg}
            </p>
          )}

          {tab === 'plan' && (
            <PlanTab
              budget={budget}
              items={items}
              trip={trip}
              days={days}
              rate={rate}
              userId={userId}
              onCreate={(input) => createItem.mutateAsync(input)}
              onUpdate={(input) => updateItem.mutateAsync(input)}
              onDelete={(input) => deleteItem.mutateAsync(input)}
            />
          )}
          {tab === 'contribution' && (
            <ContributionTab
              trip={trip}
              userId={userId}
              members={members}
              contributions={contributions}
              rate={rate}
              targetPerPersonAud={targetPerPersonAud}
              onCreate={(input) => createContribution.mutateAsync(input)}
              onUpdate={(input) => updateContribution.mutateAsync(input)}
              onDelete={(input) => deleteContribution.mutateAsync(input)}
            />
          )}
          {tab === 'expense' && (
            <ExpenseTab
              trip={trip}
              userId={userId}
              members={members}
              days={days}
              expenses={expenses}
              rate={rate}
              onCreate={(input) => createExpense.mutateAsync(input)}
              onUpdate={(input) => updateExpense.mutateAsync(input)}
              onDelete={(input) => deleteExpense.mutateAsync(input)}
            />
          )}
          {tab === 'stats' && (
            <StatsTab
              budgetItems={items}
              expenses={expenses}
              days={days}
              members={members}
              rate={rate}
            />
          )}
        </>
      )}
    </div>
  );
}

function SummaryCard({
  label,
  amount,
  tone,
}: {
  label: string;
  amount: number;
  tone: 'accent' | 'text' | 'danger';
}) {
  const color =
    tone === 'accent' ? 'text-accent' : tone === 'danger' ? 'text-danger-strong' : 'text-text';
  return (
    <div className="flex flex-col gap-1 rounded-card border border-hairline bg-card p-3">
      <div className="text-caption font-semibold text-text-muted">{label}</div>
      <div className={clsx('text-body-lg font-semibold tabular', color)}>{formatKrw(amount)}</div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={clsx(
        'h-11 flex-1 rounded-button text-body font-semibold transition-colors',
        active ? 'bg-card text-text' : 'text-text-muted',
      )}
    >
      {children}
    </button>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="mx-6 mt-5 rounded-card border border-dashed border-hairline bg-card p-5 text-center text-body-sm text-text-muted">
      {children}
    </p>
  );
}
