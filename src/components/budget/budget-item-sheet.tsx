'use client';

import { useState } from 'react';
import clsx from 'clsx';
import { Trash2 } from 'lucide-react';
import { BottomSheet, CurrencyToggle, Field, TextInput } from '@/components/ui';
import { BUDGET_CATEGORY_ICON, BUDGET_CATEGORY_LABEL } from '@/components/budget/category';
import { BUDGET_CATEGORIES } from '@/lib/budget';
import type { BudgetCategory, BudgetItem, BudgetItemDraft } from '@/lib/hooks/use-budget-items';
import type { Currency } from '@/lib/money';

type Props = {
  open: boolean;
  onClose: () => void;
  /** null 이면 새 항목 추가 */
  item: BudgetItem | null;
  /** 일차 선택지. Day 0 = 출국일. */
  days: { day: number; label: string }[];
  defaultCategory?: BudgetCategory;
  saving?: boolean;
  onSubmit: (draft: BudgetItemDraft) => void;
  onDelete: () => void;
};

export function BudgetItemSheet({
  open,
  onClose,
  item,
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
  const [memo, setMemo] = useState('');
  const [dayNo, setDayNo] = useState<number | null>(null);

  // 시트가 열리거나 편집 대상이 바뀔 때 초기화 (setState-during-render — React 19 권장)
  const openKey = open ? (item?.id ?? `new-${defaultCategory}`) : '';
  const [prevOpenKey, setPrevOpenKey] = useState(openKey);
  if (openKey !== prevOpenKey) {
    setPrevOpenKey(openKey);
    if (open) {
      setCategory(item?.category ?? defaultCategory);
      setTitle(item?.title ?? '');
      setAmount(item ? String(item.amount) : '');
      setCurrency(item?.currency ?? 'AUD');
      setMemo(item?.memo ?? '');
      setDayNo(item?.day_no ?? null);
    }
  }

  const parsed = amount.trim() ? Number(amount.trim()) : null;
  const amountOk = parsed !== null && Number.isFinite(parsed) && parsed >= 0;
  const canSubmit = title.trim().length > 0 && amountOk;

  function submit() {
    if (!canSubmit || parsed === null) return;
    onSubmit({
      category,
      title: title.trim(),
      amount: parsed,
      currency,
      memo: memo.trim() || null,
      day_no: dayNo,
    });
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={item ? '예산 항목 수정' : '예산 항목 추가'}
      description="예약 외에 들 것 같은 비용을 적어 두세요"
    >
      <div className="mt-4 flex max-h-[60vh] flex-col gap-4 overflow-y-auto pb-1">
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
          <TextInput value={title} onChange={setTitle} placeholder="예: 하루 식비" />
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

        <Field label="일차 (선택)">
          <div className="flex flex-wrap gap-2">
            <DayButton active={dayNo === null} onClick={() => setDayNo(null)}>
              여행 전체
            </DayButton>
            {days.map((d) => (
              <DayButton key={d.day} active={dayNo === d.day} onClick={() => setDayNo(d.day)}>
                Day {d.day}
              </DayButton>
            ))}
          </div>
        </Field>

        <Field label="메모 (선택)">
          <TextInput value={memo} onChange={setMemo} placeholder="예: 1인당 기준" />
        </Field>

        {item && (
          <button
            type="button"
            onClick={onDelete}
            disabled={saving}
            className="flex h-11 items-center justify-center gap-2 rounded-button border border-danger-subtle-border bg-danger-subtle text-body font-semibold text-danger-strong disabled:opacity-60"
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.5} />
            항목 삭제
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
