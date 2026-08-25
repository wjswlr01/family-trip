'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type { Currency } from '@/lib/money';

export type Contribution = {
  id: string;
  trip_id: string;
  profile_id: string;
  amount: number;
  currency: Currency;
  /** YYYY-MM-DD */
  paid_at: string;
  memo: string | null;
  created_by: string;
  created_at: string;
};

export type ContributionDraft = {
  profile_id: string;
  amount: number;
  currency: Currency;
  paid_at: string;
  memo: string | null;
};

const COLUMNS =
  'id, trip_id, profile_id, amount, currency, paid_at, memo, created_by, created_at';

const key = (tripId: string | null | undefined) => ['contributions', tripId] as const;

export function useContributions(tripId: string | null | undefined) {
  return useQuery<Contribution[]>({
    queryKey: key(tripId),
    enabled: !!tripId,
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('contributions')
        .select(COLUMNS)
        .eq('trip_id', tripId)
        .order('paid_at', { ascending: false })
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as Contribution[];
    },
  });
}

export function useCreateContribution() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: ContributionDraft & { trip_id: string; created_by: string }) => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('contributions')
        .insert(input)
        .select(COLUMNS)
        .single();
      if (error) throw error;
      return data as Contribution;
    },
    onSettled: (_d, _e, vars) => {
      qc.invalidateQueries({ queryKey: key(vars.trip_id) });
    },
  });
}

export function useUpdateContribution() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      trip_id: string;
      patch: ContributionDraft;
    }) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from('contributions').update(patch).eq('id', id);
      if (error) throw error;
    },
    onSettled: (_d, _e, vars) => {
      qc.invalidateQueries({ queryKey: key(vars.trip_id) });
    },
  });
}

export function useDeleteContribution() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id }: { id: string; trip_id: string }) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from('contributions').delete().eq('id', id);
      if (error) throw error;
    },
    onMutate: async ({ id, trip_id }) => {
      const k = key(trip_id);
      await qc.cancelQueries({ queryKey: k });
      const prev = qc.getQueryData<Contribution[]>(k);
      qc.setQueryData<Contribution[]>(k, (old) => (old ?? []).filter((it) => it.id !== id));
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
