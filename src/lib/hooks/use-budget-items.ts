'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type { Currency } from '@/lib/money';

export type BudgetCategory =
  | 'flight'
  | 'stay'
  | 'tour'
  | 'food'
  | 'transport'
  | 'shopping'
  | 'etc';

export type BudgetItem = {
  id: string;
  trip_id: string;
  category: BudgetCategory;
  title: string;
  amount: number;
  currency: Currency;
  memo: string | null;
  /** 특정 일차 비용이면 Day 번호, 여행 전체에 걸친 비용이면 null. */
  day_no: number | null;
  created_by: string;
  created_at: string;
};

export type BudgetItemDraft = {
  category: BudgetCategory;
  title: string;
  amount: number;
  currency: Currency;
  memo: string | null;
  day_no: number | null;
};

const COLUMNS =
  'id, trip_id, category, title, amount, currency, memo, day_no, created_by, created_at';

const key = (tripId: string | null | undefined) => ['budget-items', tripId] as const;

export function useBudgetItems(tripId: string | null | undefined) {
  return useQuery<BudgetItem[]>({
    queryKey: key(tripId),
    enabled: !!tripId,
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('budget_items')
        .select(COLUMNS)
        .eq('trip_id', tripId)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []) as BudgetItem[];
    },
  });
}

export function useCreateBudgetItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: BudgetItemDraft & { trip_id: string; created_by: string }) => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('budget_items')
        .insert(input)
        .select(COLUMNS)
        .single();
      if (error) throw error;
      return data as BudgetItem;
    },
    onSettled: (_d, _e, vars) => {
      qc.invalidateQueries({ queryKey: key(vars.trip_id) });
    },
  });
}

export function useUpdateBudgetItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; trip_id: string; patch: BudgetItemDraft }) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from('budget_items').update(patch).eq('id', id);
      if (error) throw error;
    },
    onSettled: (_d, _e, vars) => {
      qc.invalidateQueries({ queryKey: key(vars.trip_id) });
    },
  });
}

export function useDeleteBudgetItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id }: { id: string; trip_id: string }) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from('budget_items').delete().eq('id', id);
      if (error) throw error;
    },
    onMutate: async ({ id, trip_id }) => {
      const k = key(trip_id);
      await qc.cancelQueries({ queryKey: k });
      const prev = qc.getQueryData<BudgetItem[]>(k);
      qc.setQueryData<BudgetItem[]>(k, (old) => (old ?? []).filter((it) => it.id !== id));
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
