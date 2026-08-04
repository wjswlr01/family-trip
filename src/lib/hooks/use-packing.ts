'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export type PackingCategory = 'document' | 'clothing' | 'electronics' | 'toiletry' | 'etc';

export type PackingAssignee = {
  profile_id: string;
  checked: boolean;
  checked_at: string | null;
};

export type PackingItem = {
  id: string;
  trip_id: string;
  title: string;
  category: PackingCategory;
  sort_order: number;
  created_by: string | null;
  created_at: string;
  assignees: PackingAssignee[];
};

const COLUMNS =
  'id, trip_id, title, category, sort_order, created_by, created_at, assignees:packing_assignees (profile_id, checked, checked_at)';

const key = (tripId: string) => ['packing', tripId] as const;

export function usePackingItems(tripId: string | null | undefined) {
  return useQuery<PackingItem[]>({
    queryKey: key(tripId ?? ''),
    enabled: !!tripId,
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('packing_items')
        .select(COLUMNS)
        .eq('trip_id', tripId)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as PackingItem[];
    },
  });
}

export type AddPackingInput = {
  trip_id: string;
  title: string;
  category: PackingCategory;
  created_by: string;
  assignee_ids: string[];
};

export function useAddPackingItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: AddPackingInput) => {
      const supabase = createSupabaseBrowserClient();
      const { data: item, error } = await supabase
        .from('packing_items')
        .insert({
          trip_id: input.trip_id,
          title: input.title,
          category: input.category,
          created_by: input.created_by,
        })
        .select('id')
        .single();
      if (error) throw error;

      if (input.assignee_ids.length > 0) {
        const { error: assignErr } = await supabase
          .from('packing_assignees')
          .insert(input.assignee_ids.map((profile_id) => ({ packing_item_id: item.id, profile_id })));
        if (assignErr) throw assignErr;
      }
      return item.id as string;
    },
    onSettled: (_d, _e, vars) => {
      qc.invalidateQueries({ queryKey: key(vars.trip_id) });
    },
  });
}

/** 담당자를 갈아 끼운다 — 편집 시트에서 체크 상태를 유지하며 재배정할 때. */
export function useReassignPackingItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      trip_id: string;
      packing_item_id: string;
      assignee_ids: string[];
      existing: PackingAssignee[];
    }) => {
      const supabase = createSupabaseBrowserClient();
      const nextSet = new Set(input.assignee_ids);
      const prevSet = new Set(input.existing.map((a) => a.profile_id));
      const toAdd = input.assignee_ids.filter((id) => !prevSet.has(id));
      const toRemove = input.existing
        .filter((a) => !nextSet.has(a.profile_id))
        .map((a) => a.profile_id);

      if (toRemove.length > 0) {
        const { error } = await supabase
          .from('packing_assignees')
          .delete()
          .eq('packing_item_id', input.packing_item_id)
          .in('profile_id', toRemove);
        if (error) throw error;
      }
      if (toAdd.length > 0) {
        const { error } = await supabase
          .from('packing_assignees')
          .insert(toAdd.map((profile_id) => ({ packing_item_id: input.packing_item_id, profile_id })));
        if (error) throw error;
      }
    },
    onSettled: (_d, _e, vars) => {
      qc.invalidateQueries({ queryKey: key(vars.trip_id) });
    },
  });
}

/** 아이템 자체 수정 (제목·카테고리). 담당자는 useReassignPackingItem 로. */
export function useUpdatePackingItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      trip_id: string;
      patch: { title?: string; category?: PackingCategory };
    }) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from('packing_items').update(patch).eq('id', id);
      if (error) throw error;
    },
    onSettled: (_d, _e, vars) => {
      qc.invalidateQueries({ queryKey: key(vars.trip_id) });
    },
  });
}

export function useDeletePackingItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id }: { id: string; trip_id: string }) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from('packing_items').delete().eq('id', id);
      if (error) throw error;
    },
    onMutate: async ({ id, trip_id }) => {
      const k = key(trip_id);
      await qc.cancelQueries({ queryKey: k });
      const prev = qc.getQueryData<PackingItem[]>(k);
      qc.setQueryData<PackingItem[]>(k, (old) => (old ?? []).filter((p) => p.id !== id));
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

/** 본인 배정분의 체크 토글. RLS 로 다른 사람의 것은 서버에서 거부된다. */
export function useTogglePackingCheck() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      trip_id: string;
      packing_item_id: string;
      profile_id: string;
      next: boolean;
    }) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase
        .from('packing_assignees')
        .update({
          checked: input.next,
          checked_at: input.next ? new Date().toISOString() : null,
        })
        .eq('packing_item_id', input.packing_item_id)
        .eq('profile_id', input.profile_id);
      if (error) throw error;
    },
    onMutate: async (vars) => {
      const k = key(vars.trip_id);
      await qc.cancelQueries({ queryKey: k });
      const prev = qc.getQueryData<PackingItem[]>(k);
      qc.setQueryData<PackingItem[]>(k, (old) =>
        (old ?? []).map((it) =>
          it.id === vars.packing_item_id
            ? {
                ...it,
                assignees: it.assignees.map((a) =>
                  a.profile_id === vars.profile_id
                    ? { ...a, checked: vars.next, checked_at: vars.next ? new Date().toISOString() : null }
                    : a,
                ),
              }
            : it,
        ),
      );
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
