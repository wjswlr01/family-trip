'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type { CommentAuthor } from './use-comments';

export type WishlistItem = {
  id: string;
  place_id: string;
  text: string;
  checked: boolean;
  created_by: string;
  created_at: string;
  author: CommentAuthor | null;
};

const COLUMNS =
  'id, place_id, text, checked, created_by, created_at, author:profiles!place_wishlist_created_by_fkey (id, nickname, color, avatar_url)';

const key = (placeId: string) => ['wishlist', placeId] as const;

export function useWishlist(placeId: string, enabled = true) {
  return useQuery<WishlistItem[]>({
    queryKey: key(placeId),
    enabled,
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('place_wishlist')
        .select(COLUMNS)
        .eq('place_id', placeId)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as WishlistItem[];
    },
  });
}

export function useAddWishlistItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      place_id,
      text,
      userId,
    }: {
      place_id: string;
      text: string;
      userId: string;
      /** 낙관적 행에 붙일 작성자. 프로필을 아직 못 받아왔으면 없어도 저장은 된다. */
      author: CommentAuthor | null;
    }) => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('place_wishlist')
        .insert({ place_id, text, created_by: userId })
        .select(COLUMNS)
        .single();
      if (error) throw error;
      return data as unknown as WishlistItem;
    },
    onMutate: async ({ place_id, text, userId, author }) => {
      const k = key(place_id);
      await qc.cancelQueries({ queryKey: k });
      const prev = qc.getQueryData<WishlistItem[]>(k);
      const optimistic: WishlistItem = {
        id: `pending-${Date.now()}`,
        place_id,
        text,
        checked: false,
        created_by: userId,
        created_at: new Date().toISOString(),
        author,
      };
      qc.setQueryData<WishlistItem[]>(k, (old) => [...(old ?? []), optimistic]);
      return { prev, k };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(ctx.k, ctx.prev);
    },
    onSettled: (_data, _err, vars) => {
      qc.invalidateQueries({ queryKey: key(vars.place_id) });
    },
  });
}

/** 체크는 적은 사람이 아니어도 누를 수 있다 (RLS update = 가족 전원). */
export function useToggleWishlistItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, checked }: { id: string; place_id: string; checked: boolean }) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from('place_wishlist').update({ checked }).eq('id', id);
      if (error) throw error;
    },
    onMutate: async ({ id, place_id, checked }) => {
      const k = key(place_id);
      await qc.cancelQueries({ queryKey: k });
      const prev = qc.getQueryData<WishlistItem[]>(k);
      qc.setQueryData<WishlistItem[]>(k, (old) =>
        (old ?? []).map((it) => (it.id === id ? { ...it, checked } : it)),
      );
      return { prev, k };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(ctx.k, ctx.prev);
    },
    onSettled: (_data, _err, vars) => {
      qc.invalidateQueries({ queryKey: key(vars.place_id) });
    },
  });
}

export function useDeleteWishlistItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id }: { id: string; place_id: string }) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from('place_wishlist').delete().eq('id', id);
      if (error) throw error;
    },
    onMutate: async ({ id, place_id }) => {
      const k = key(place_id);
      await qc.cancelQueries({ queryKey: k });
      const prev = qc.getQueryData<WishlistItem[]>(k);
      qc.setQueryData<WishlistItem[]>(k, (old) => (old ?? []).filter((it) => it.id !== id));
      return { prev, k };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(ctx.k, ctx.prev);
    },
    onSettled: (_data, _err, vars) => {
      qc.invalidateQueries({ queryKey: key(vars.place_id) });
    },
  });
}
