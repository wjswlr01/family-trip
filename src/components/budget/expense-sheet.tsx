'use client';

import { useState } from 'react';
import clsx from 'clsx';
import { Trash2, Wallet } from 'lucide-react';
import { Avatar, BottomSheet, CurrencyToggle, Field, TextInput } from '@/components/ui';
import { BUDGET_CATEGORY_ICON, BUDGET_CATEGORY_LABEL } from '@/components/budget/category';
import { BUDGET_CATEGORIES } from '@/lib/budget';
import type { BudgetCategory } from '@/lib/hooks/use-budget-items';
import type { Expense, ExpenseDraft } from '@/lib/hooks/use-expenses';
import type { CommentAuthor } from '@/lib/hooks/use-comments';
import type { Currency } from '@/lib/money';

type Props = {
  open: boolean;
  onClose: () => void;
  /** null 이면 새 지출 추가 */
  item: Expense | null;
  members: CommentAuthor[];
  days: { day: number; label: string }[];
  defaultCategory?: BudgetCategory;
  saving?: boolean;
  onSubmit: (draft: ExpenseDraft) => void;
  onDelete: () => void;
};

export function ExpenseSheet({
  open,
  onClose,
  item,
  members,
  days,
  defaultCategory = 'food',
  saving,
  onSubmit,
  onDelete,
}: Props) {
  const [category, setCategory] = useState<BudgetCategory>(defaultCategory);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>('AUD');
  const [spentAt, setSpentAt] = useState(today());
  const [dayNo, setDayNo] = useState<number | null>(null);
  const [paidBy, setPaidBy] = useState<string | null>(null);
  const [fromPool, setFromPool] = useState(true);
  const [memo, setMemo] = useState('');

  const openKey = open ? (item?.id ?? `new-${defaultCategory}`) : '';
  const [prevOpenKey, setPrevOpenKey] = useState(openKey);
  if (openKey !== prevOpenKey) {
    setPrevOpenKey(openKey);
    if (open) {
      setCategory(item?.category ?? defaultCategory);
      setTitle(item?.title ?? '');
      setAmount(item ? String(item.amount) : '');
      setCurrency(item?.currency ?? 'AUD');
      setSpentAt(item?.spent_at ?? today());
      setDayNo(item?.day_no ?? null);
      setPaidBy(item?.paid_by ?? null);
      setFromPool(item?.from_pool ?? true);
      setMemo(item?.memo ?? '');
    }
  }

  const parsed = amount.trim() ? Number(amount.trim()) : null;
  const amountOk = parsed !== null && Number.isFinite(parsed) && parsed > 0;
  // 정산 필요(개인 카드)면 결제자가 반드시 필요하다 (DB 제약과 동일).
  const payerOk = fromPool || !!paidBy;
  const canSubmit = title.trim().length > 0 && amountOk && !!spentAt && payerOk;

  function submit() {
    if (!canSubmit || parsed === null) return;
    onSubmit({
      category,
      title: title.trim(),
      amount: parsed,
      currency,
      spent_at: spentAt,
      day_no: dayNo,
      paid_by: paidBy,
      from_pool: fromPool,
      memo: memo.trim() || null,
    });
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={item ? '지출 수정' : '지출 추가'}
      description="실제로 나간 돈을 기록하세요"
    >
      <div className="mt-4 flex max-h-[65vh] flex-col gap-4 overflow-y-auto pb-1">
        <Field label="분류">
          <div className="flex flex-wrap gap-2">
            {BUDGET_CATEGORIES.map((c) => {
              const Icon = BUDGET_CATEGORY_ICON[c];
              const active = category === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  aria-pressed={active}
                  className={clsx(
                    'flex h-11 flex-none items-center gap-1.5 rounded-button px-3.5 text-label font-semibold transition-colors',
                    active
                      ? 'bg-accent text-white'
                      : 'border border-hairline bg-card text-text-muted',
                  )}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.5} />
                  {BUDGET_CATEGORY_LABEL[c]}
                </button>
              );
            })}
          </div>
        </Field>

        <Field label="항목">
          <TextInput value={title} onChange={setTitle} placeholder="예: 오페라 하우스 투어" />
        </Field>

        <Field label="금액">
          <div className="flex gap-2">
            <TextInput
              type="number"
              value={amount}
              onChange={setAmount}
              placeholder="0"
              invalid={!!amount.trim() && !amountOk}
              className="flex-1"
            />
            <CurrencyToggle value={currency} onChange={setCurrency} />
          </div>
        </Field>

        <Field label="결제일">
          <TextInput type="date" value={spentAt} onChange={setSpentAt} />
        </Field>

        <Field label="일차 (선택)">
          <div className="flex flex-wrap gap-2">
            <DayButton active={dayNo === null} onClick={() => setDayNo(null)}>
              해당 없음
            </DayButton>
            {days.map((d) => (
              <DayButton key={d.day} active={dayNo === d.day} onClick={() => setDayNo(d.day)}>
                Day {d.day}
              </DayButton>
            ))}
          </div>
        </Field>

        <Field label="자금 · 결제자">
          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              <PoolButton
                active={fromPool}
                onClick={() => {
                  setFromPool(true);
                }}
              >
                공동 자금
              </PoolButton>
              <PoolButton
                active={!fromPool}
                onClick={() => {
                  setFromPool(false);
                  if (!paidBy && members[0]) setPaidBy(members[0].id);
                }}
              >
                개인 카드 (정산 필요)
              </PoolButton>
            </div>
            <div className="flex flex-wrap gap-2">
              {fromPool && (
                <button
                  type="button"
                  onClick={() => setPaidBy(null)}
                  aria-pressed={paidBy === null}
                  className={clsx(
                    'flex h-11 flex-none items-center gap-2 rounded-button px-3 text-label font-semibold transition-colors',
                    paidBy === null
                      ? 'bg-accent text-white'
                      : 'border border-hairline bg-card text-text-muted',
                  )}
                >
                  <Wallet className="h-4 w-4" strokeWidth={1.5} />
                  공동 지갑
                </button>
              )}
              {members.map((m) => {
                const active = paidBy === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaidBy(m.id)}
                    aria-pressed={active}
                    className={clsx(
                      'flex h-11 flex-none items-center gap-2 rounded-button px-3 text-label font-semibold transition-colors',
                      active
                        ? 'bg-accent text-white'
                        : 'border border-hairline bg-card text-text-muted',
                    )}
                  >
                    <Avatar
                      nickname={m.nickname}
                      color={m.color}
                      avatarUrl={m.avatar_url}
                      size="sm"
                    />
                    {m.nickname}
                  </button>
                );
              })}
            </div>
            {!fromPool && !paidBy && (
              <p className="text-caption text-danger-strong">
                개인 카드 결제는 누가 긁었는지 골라야 정산할 수 있어요.
              </p>
            )}
          </div>
        </Field>

        <Field label="메모 (선택)">
          <TextInput value={memo} onChange={setMemo} placeholder="예: 4명분" />
        </Field>

        {item && (
          <button
            type="button"
            onClick={onDelete}
            disabled={saving}
            className="flex h-11 items-center justify-center gap-2 rounded-button border border-danger-subtle-border bg-danger-subtle text-body font-semibold text-danger-strong disabled:opacity-60"
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.5} />
            지출 삭제
          </button>
        )}
      </div>

      <div className="mt-5 flex gap-2">
        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          className="h-13 flex-none rounded-button border border-hairline bg-card px-6 text-body font-semibold text-text-muted disabled:opacity-60"
        >
          취소
        </button>
        <button
          type="button"
          disabled={!canSubmit || saving}
          onClick={submit}
          className="h-13 flex-1 rounded-button bg-accent text-body-lg font-semibold text-white disabled:bg-accent-disabled"
        >
          {saving ? '저장 중…' : '저장'}
        </button>
      </div>
    </BottomSheet>
  );
}

function DayButton({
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
        'h-11 flex-none rounded-button px-3.5 text-label font-semibold transition-colors',
        active ? 'bg-accent text-white' : 'border border-hairline bg-card text-text-muted',
      )}
    >
      {children}
    </button>
  );
}

function PoolButton({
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
        'h-11 flex-1 rounded-button px-3.5 text-label font-semibold transition-colors',
        active ? 'bg-accent text-white' : 'border border-hairline bg-card text-text-muted',
      )}
    >
      {children}
    </button>
  );
}

function today(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
