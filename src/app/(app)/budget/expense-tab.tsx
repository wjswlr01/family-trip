'use client';

import { useMemo, useState } from 'react';
import clsx from 'clsx';
import { Plus, Wallet } from 'lucide-react';
import { ExpenseSheet } from '@/components/budget/expense-sheet';
import { BUDGET_CATEGORY_ICON, BUDGET_CATEGORY_LABEL } from '@/components/budget/category';
import { Avatar, ConfirmSheet, useConfirmSheet } from '@/components/ui';
import { BUDGET_CATEGORIES } from '@/lib/budget';
import type { BudgetCategory } from '@/lib/hooks/use-budget-items';
import type { CommentAuthor } from '@/lib/hooks/use-comments';
import type { Expense, ExpenseDraft } from '@/lib/hooks/use-expenses';
import { formatKrwFirst } from '@/lib/money';

type Filter = 'all' | BudgetCategory;

type Props = {
  trip: { id: string };
  userId: string;
  members: CommentAuthor[];
  days: { day: number; label: string }[];
  expenses: Expense[];
  rate: number;
  onCreate: (
    input: ExpenseDraft & { trip_id: string; created_by: string },
  ) => Promise<unknown>;
  onUpdate: (input: { id: string; trip_id: string; patch: ExpenseDraft }) => Promise<unknown>;
  onDelete: (input: { id: string; trip_id: string }) => Promise<unknown>;
};

export function ExpenseTab({
  trip,
  userId,
  members,
  days,
  expenses,
  rate,
  onCreate,
  onUpdate,
  onDelete,
}: Props) {
  const { ask, confirmProps } = useConfirmSheet();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const usedCategories = useMemo(() => {
    const s = new Set<BudgetCategory>();
    expenses.forEach((e) => s.add(e.category));
    return BUDGET_CATEGORIES.filter((c) => s.has(c));
  }, [expenses]);

  const filtered = useMemo(
    () => (filter === 'all' ? expenses : expenses.filter((e) => e.category === filter)),
    [expenses, filter],
  );

  async function submit(draft: ExpenseDraft) {
    setErrorMsg(null);
    setBusy(true);
    try {
      if (editing) {
        await onUpdate({ id: editing.id, trip_id: trip.id, patch: draft });
      } else {
        await onCreate({ ...draft, trip_id: trip.id, created_by: userId });
      }
      setSheetOpen(false);
      setEditing(null);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '저장에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!editing) return;
    const ok = await ask({
      title: '이 지출을 삭제할까요?',
      description: editing.title,
    });
    if (!ok) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      await onDelete({ id: editing.id, trip_id: trip.id });
      setSheetOpen(false);
      setEditing(null);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '삭제에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {usedCategories.length > 0 && (
        <div className="mx-6 mt-3 flex gap-1.5 overflow-x-auto pb-1">
          <FilterChip active={filter === 'all'} onClick={() => setFilter('all')}>
            전체
          </FilterChip>
          {usedCategories.map((c) => (
            <FilterChip key={c} active={filter === c} onClick={() => setFilter(c)}>
              {BUDGET_CATEGORY_LABEL[c]}
            </FilterChip>
          ))}
        </div>
      )}

      <section className="mx-6 mt-3 flex flex-col overflow-hidden rounded-card border border-hairline bg-card">
        {filtered.length === 0 ? (
          <p className="px-4 py-6 text-center text-body-sm text-text-muted">
            {expenses.length === 0
              ? '아직 지출 내역이 없어요.'
              : '이 카테고리에 지출이 없어요.'}
          </p>
        ) : (
          <ul>
            {filtered.map((e) => {
              const Icon = BUDGET_CATEGORY_ICON[e.category];
              const payer = e.paid_by ? memberById.get(e.paid_by) : null;
              const meta = [
                formatDate(e.spent_at),
                e.day_no !== null ? `Day ${e.day_no}` : null,
                e.memo,
              ].filter(Boolean);
              return (
                <li key={e.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(e);
                      setSheetOpen(true);
                    }}
                    className="flex w-full items-center gap-3 border-b border-hairline px-4 py-3 text-left last:border-b-0"
                  >
                    <div className="grid h-9 w-9 flex-none place-items-center rounded-card bg-mute text-text">
                      <Icon className="h-4.5 w-4.5" strokeWidth={1.5} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-body text-text">{e.title}</span>
                        {!e.from_pool && (
                          <span className="flex-none rounded-full bg-warning-subtle px-1.5 py-0.5 text-caption font-semibold text-warning-strong">
                            정산 필요
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        {payer ? (
                          <Avatar
                            nickname={payer.nickname}
                            color={payer.color}
                            avatarUrl={payer.avatar_url}
                            size="sm"
                          />
                        ) : (
                          <Wallet
                            className="h-3.5 w-3.5 text-text-muted"
                            strokeWidth={1.5}
                            aria-label="공동 지갑"
                          />
                        )}
                        <span className="truncate text-caption text-text-muted">
                          {payer?.nickname ?? '공동 지갑'}
                          {meta.length > 0 ? ` · ${meta.join(' · ')}` : ''}
                        </span>
                      </div>
                    </div>
                    <span className="flex-none text-body-sm font-semibold tabular text-text">
                      {formatKrwFirst(e.amount, e.currency, rate)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {errorMsg && (
        <p className="mx-6 mt-3 rounded-button bg-danger-subtle px-3 py-2 text-body-sm text-danger-strong">
          {errorMsg}
        </p>
      )}

      <div className="px-6 pt-4">
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setSheetOpen(true);
          }}
          className="flex h-13 w-full items-center justify-center gap-1.5 rounded-button bg-accent text-body-lg font-semibold text-white"
        >
          <Plus className="h-5 w-5" strokeWidth={2} />
          지출 추가
        </button>
      </div>

      <ExpenseSheet
        open={sheetOpen}
        onClose={() => {
          setSheetOpen(false);
          setEditing(null);
        }}
        item={editing}
        members={members}
        days={days}
        saving={busy}
        onSubmit={submit}
        onDelete={remove}
      />

      <ConfirmSheet {...confirmProps} stacked />
    </>
  );
}

function FilterChip({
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
        'h-9 flex-none rounded-button px-3 text-label font-semibold transition-colors',
        active ? 'bg-accent text-white' : 'border border-hairline bg-card text-text-muted',
      )}
    >
      {children}
    </button>
  );
}

function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${y}.${m}.${d}`;
}
