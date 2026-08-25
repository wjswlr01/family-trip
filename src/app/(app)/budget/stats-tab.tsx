'use client';

import { useMemo } from 'react';
import clsx from 'clsx';
import { Wallet } from 'lucide-react';
import { BUDGET_CATEGORY_ICON, BUDGET_CATEGORY_LABEL } from '@/components/budget/category';
import { Avatar } from '@/components/ui';
import type { BudgetItem } from '@/lib/hooks/use-budget-items';
import type { CommentAuthor } from '@/lib/hooks/use-comments';
import type { Expense } from '@/lib/hooks/use-expenses';
import {
  categoryComparison,
  dailyExpenses,
  expensesByPayer,
  monthlyExpenses,
} from '@/lib/ledger';
import { formatKrw } from '@/lib/money';

type Props = {
  budgetItems: BudgetItem[];
  expenses: Expense[];
  days: { day: number; label: string }[];
  members: CommentAuthor[];
  rate: number;
};

export function StatsTab({ budgetItems, expenses, days, members, rate }: Props) {
  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const categories = useMemo(
    () => categoryComparison(budgetItems, expenses, rate),
    [budgetItems, expenses, rate],
  );
  const monthly = useMemo(() => monthlyExpenses(expenses, rate), [expenses, rate]);
  const daily = useMemo(
    () => dailyExpenses(expenses, days, rate).filter((d) => d.count > 0),
    [expenses, days, rate],
  );
  const byPayer = useMemo(() => expensesByPayer(expenses, rate), [expenses, rate]);

  if (expenses.length === 0 && budgetItems.length === 0) {
    return (
      <p className="mx-6 mt-5 rounded-card border border-dashed border-hairline bg-card p-5 text-center text-body-sm text-text-muted">
        계획이나 지출을 먼저 기록하면 통계가 나타나요.
      </p>
    );
  }

  const monthlyMax = Math.max(1, ...monthly.map((m) => m.totalAud));
  const dailyMax = Math.max(1, ...daily.map((d) => d.totalAud));
  const catMax = Math.max(
    1,
    ...categories.map((c) => Math.max(c.plannedAud, c.actualAud)),
  );

  return (
    <div className="flex flex-col gap-3 pt-3">
      {categories.length > 0 && (
        <section className="mx-6 flex flex-col overflow-hidden rounded-card border border-hairline bg-card">
          <div className="border-b border-hairline px-4 py-2.5 text-label font-semibold text-text-muted">
            카테고리별 계획 vs 실제
          </div>
          {categories.map((c) => {
            const Icon = BUDGET_CATEGORY_ICON[c.category];
            const planPct = Math.round((c.plannedAud / catMax) * 100);
            const actualPct = Math.round((c.actualAud / catMax) * 100);
            const over = c.diffAud > 0;
            return (
              <div
                key={c.category}
                className="flex flex-col gap-2 border-b border-hairline px-4 py-3 last:border-b-0"
              >
                <div className="flex items-center gap-2">
                  <div className="grid h-7 w-7 flex-none place-items-center rounded-card bg-mute text-text">
                    <Icon className="h-4 w-4" strokeWidth={1.5} />
                  </div>
                  <div className="min-w-0 flex-1 text-body font-semibold text-text">
                    {BUDGET_CATEGORY_LABEL[c.category]}
                  </div>
                  <span
                    className={clsx(
                      'flex-none text-caption font-semibold tabular',
                      c.diffAud === 0
                        ? 'text-text-muted'
                        : over
                          ? 'text-danger-strong'
                          : 'text-accent',
                    )}
                  >
                    {c.diffAud === 0
                      ? '±0'
                      : `${over ? '+' : '−'}${formatKrw(Math.abs(c.diffAud) * rate)}`}
                  </span>
                </div>
                <div className="flex flex-col gap-1.5">
                  <BarRow
                    label="계획"
                    pct={planPct}
                    amount={formatKrw(c.plannedAud * rate)}
                    tone="muted"
                  />
                  <BarRow
                    label="실제"
                    pct={actualPct}
                    amount={formatKrw(c.actualAud * rate)}
                    tone={over ? 'danger' : 'accent'}
                  />
                </div>
              </div>
            );
          })}
        </section>
      )}

      {monthly.length > 0 && (
        <section className="mx-6 flex flex-col overflow-hidden rounded-card border border-hairline bg-card">
          <div className="border-b border-hairline px-4 py-2.5 text-label font-semibold text-text-muted">
            월별 지출
          </div>
          {monthly.map((m) => (
            <div
              key={m.month}
              className="flex items-center gap-3 border-b border-hairline px-4 py-2.5 last:border-b-0"
            >
              <div className="flex-none text-body font-semibold tabular text-text">
                {formatMonth(m.month)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="h-2 w-full overflow-hidden rounded-full bg-mute">
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{ width: `${(m.totalAud / monthlyMax) * 100}%` }}
                  />
                </div>
              </div>
              <div className="flex-none text-right">
                <div className="text-body-sm font-semibold tabular text-text">
                  {formatKrw(m.totalAud * rate)}
                </div>
                <div className="text-caption tabular text-text-muted">{m.count}건</div>
              </div>
            </div>
          ))}
        </section>
      )}

      {daily.length > 0 && (
        <section className="mx-6 flex flex-col overflow-hidden rounded-card border border-hairline bg-card">
          <div className="border-b border-hairline px-4 py-2.5 text-label font-semibold text-text-muted">
            일자별 지출 (여행 중)
          </div>
          {daily.map((d) => (
            <div
              key={d.dayNo}
              className="flex items-center gap-3 border-b border-hairline px-4 py-2.5 last:border-b-0"
            >
              <div className="flex-none">
                <div className="text-body font-semibold text-text">Day {d.dayNo}</div>
                <div className="text-caption text-text-muted">{d.dateLabel}</div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="h-2 w-full overflow-hidden rounded-full bg-mute">
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{ width: `${(d.totalAud / dailyMax) * 100}%` }}
                  />
                </div>
              </div>
              <div className="flex-none text-right">
                <div className="text-body-sm font-semibold tabular text-text">
                  {formatKrw(d.totalAud * rate)}
                </div>
                <div className="text-caption tabular text-text-muted">{d.count}건</div>
              </div>
            </div>
          ))}
        </section>
      )}

      {byPayer.length > 0 && (
        <section className="mx-6 flex flex-col overflow-hidden rounded-card border border-hairline bg-card">
          <div className="border-b border-hairline px-4 py-2.5 text-label font-semibold text-text-muted">
            사람별 결제 합계
          </div>
          {byPayer.map((row) => {
            const member = row.profile_id ? memberById.get(row.profile_id) : null;
            return (
              <div
                key={row.profile_id ?? '__pool__'}
                className="flex items-center gap-3 border-b border-hairline px-4 py-3 last:border-b-0"
              >
                {member ? (
                  <Avatar
                    nickname={member.nickname}
                    color={member.color}
                    avatarUrl={member.avatar_url}
                    size="md"
                  />
                ) : (
                  <div className="grid h-7 w-7 flex-none place-items-center rounded-full bg-mute text-text-muted">
                    <Wallet className="h-4 w-4" strokeWidth={1.5} />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-body text-text">
                    {member?.nickname ?? '공동 지갑'}
                  </div>
                  <div className="text-caption text-text-muted">{row.count}건</div>
                </div>
                <div className="flex-none text-body-sm font-semibold tabular text-text">
                  {formatKrw(row.totalAud * rate)}
                </div>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}

function BarRow({
  label,
  pct,
  amount,
  tone,
}: {
  label: string;
  pct: number;
  amount: string;
  tone: 'muted' | 'accent' | 'danger';
}) {
  const color =
    tone === 'muted' ? 'bg-text-disabled' : tone === 'accent' ? 'bg-accent' : 'bg-danger';
  return (
    <div className="flex items-center gap-2">
      <span className="w-10 flex-none text-caption text-text-muted">{label}</span>
      <div className="min-w-0 flex-1">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-mute">
          <div className={clsx('h-full rounded-full', color)} style={{ width: `${pct}%` }} />
        </div>
      </div>
      <span className="flex-none text-caption tabular text-text-muted">{amount}</span>
    </div>
  );
}

function formatMonth(month: string): string {
  const [y, m] = month.split('-');
  if (!y || !m) return month;
  return `${y}.${m}`;
}
