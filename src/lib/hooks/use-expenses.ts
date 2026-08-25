'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type { BudgetCategory } from '@/lib/hooks/use-budget-items';
import type { Currency } from '@/lib/money';

export type Expense = {
  id: string;
  trip_id: string;
  amount: number;
  currency: Currency;
  /** YYYY-MM-DD */
  spent_at: string;
  title: string;
  category: BudgetCategory;
  /** 특정 일차 지출이면 Day 번호, 여행 준비 기간 결제·항공권 등은 null. */
  day_no: number | null;
  /** 누가 카드를 긁었는지. 공동 자금(현금 지갑) 결제면 null. */
  paid_by: string | null;
  /** false = 개인 카드 등 정산이 필요한 결제. 잔고에서 차감하지 않는다. */
  from_pool: boolean;
  memo: string | null;
  created_by: string;
  created_at: string;
};

export type ExpenseDraft = {
  amount: number;
  currency: Currency;
  spent_at: string;
  title: string;
  category: BudgetCategory;
  day_no: number | null;
  paid_by: string | null;
  from_pool: boolean;
  memo: string | null;
};

const COLUMNS =
  'id, trip_id, amount, currency, spent_at, title, category, day_no, paid_by, from_pool, memo, created_by, created_at';

const key = (tripId: string | null | undefined) => ['expenses', tripId] as const;

export function useExpenses(tripId: string | null | undefined) {
  return useQuery<Expense[]>({
    queryKey: key(tripId),
    enabled: !!tripId,
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('expenses')
        .select(COLUMNS)
        .eq('trip_id', tripId)
        .order('spent_at', { ascending: false })
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as Expense[];
    },
  });
}

export function useCreateExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: ExpenseDraft & { trip_id: string; created_by: string }) => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('expenses')
        .insert(input)
        .select(COLUMNS)
        .single();
      if (error) throw error;
      return data as Expense;
    },
    onSettled: (_d, _e, vars) => {
      qc.invalidateQueries({ queryKey: key(vars.trip_id) });
    },
  });
}

export function useUpdateExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; trip_id: string; patch: ExpenseDraft }) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from('expenses').update(patch).eq('id', id);
      if (error) throw error;
    },
    onSettled: (_d, _e, vars) => {
      qc.invalidateQueries({ queryKey: key(vars.trip_id) });
    },
  });
}

export function useDeleteExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id }: { id: string; trip_id: string }) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from('expenses').delete().eq('id', id);
      if (error) throw error;
    },
    onMutate: async ({ id, trip_id }) => {
      const k = key(trip_id);
      await qc.cancelQueries({ queryKey: k });
      const prev = qc.getQueryData<Expense[]>(k);
      qc.setQueryData<Expense[]>(k, (old) => (old ?? []).filter((it) => it.id !== id));
      return { prev, k };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(ctx.k, ctx.prev);
    },
    onSettled: (_d, _e, vars) => {
      qc.invalidateQueries({ queryKey: key(vars.trip_id) });
    },
  });
}
