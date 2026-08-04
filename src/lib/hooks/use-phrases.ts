'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export type Phrase = {
  id: string;
  trip_id: string;
  source_text: string;
  translated_text: string;
  /** 영어(translated_text)를 부모님이 소리 내어 읽을 수 있도록 한 한글 발음. LLM 이 채운다. */
  pronunciation: string | null;
  sort_order: number;
  is_default: boolean;
  hidden: boolean;
  created_by: string | null;
  created_at: string;
};

const COLUMNS =
  'id, trip_id, source_text, translated_text, pronunciation, sort_order, is_default, hidden, created_by, created_at';

const key = (tripId: string) => ['phrases', tripId] as const;

// 블루마운틴처럼 데이터가 안 터지는 곳에서도 즐겨찾기 문장은 보여야 한다.
// 마지막으로 받은 목록을 localStorage 에 통째로 두고, 네트워크가 죽으면 그걸 쓴다.
const cacheKey = (tripId: string) => `phrases:${tripId}`;

function readCache(tripId: string): Phrase[] | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const raw = window.localStorage.getItem(cacheKey(tripId));
    if (!raw) return undefined;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Phrase[]) : undefined;
  } catch {
    return undefined;
  }
}

function writeCache(tripId: string, rows: Phrase[]): void {
  try {
    window.localStorage.setItem(cacheKey(tripId), JSON.stringify(rows));
  } catch {
    // 저장 공간이 없으면 캐시는 포기한다 — 온라인 동작에는 영향이 없다.
  }
}

export function usePhrases(tripId: string | null | undefined) {
  return useQuery<Phrase[]>({
    queryKey: key(tripId ?? ''),
    enabled: !!tripId,
    initialData: () => (tripId ? readCache(tripId) : undefined),
    initialDataUpdatedAt: 0, // 캐시는 어디까지나 오프라인 대비 — 붙으면 곧바로 다시 받는다.
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      try {
        const { data, error } = await supabase
          .from('phrases')
          .select(COLUMNS)
          .eq('trip_id', tripId)
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true });
        if (error) throw error;
        const rows = (data ?? []) as Phrase[];
        writeCache(tripId!, rows);
        return rows;
      } catch (e) {
        const cached = readCache(tripId!);
        if (cached) return cached;
        throw e;
      }
    },
  });
}

export function useAddPhrase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      trip_id: string;
      source_text: string;
      translated_text: string;
      /** 저장 시점에 알려진 발음. 없으면 null 로 두었다가 나중에 표시할 때 채운다. */
      pronunciation: string | null;
      created_by: string;
    }) => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('phrases')
        .insert({ ...input, sort_order: 100 })
        .select(COLUMNS)
        .single();
      if (error) throw error;
      return data as Phrase;
    },
    onSettled: (_d, _e, vars) => {
      qc.invalidateQueries({ queryKey: key(vars.trip_id) });
    },
  });
}

/** 기본 문장은 지우지 않고 숨긴다 — 마이그레이션이 다시 심어도 안 돌아오게. */
export function useHidePhrase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id }: { id: string; trip_id: string }) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from('phrases').update({ hidden: true }).eq('id', id);
      if (error) throw error;
    },
    onMutate: async ({ id, trip_id }) => {
      const k = key(trip_id);
      await qc.cancelQueries({ queryKey: k });
      const prev = qc.getQueryData<Phrase[]>(k);
      qc.setQueryData<Phrase[]>(k, (old) =>
        (old ?? []).map((p) => (p.id === id ? { ...p, hidden: true } : p)),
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

export function useDeletePhrase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id }: { id: string; trip_id: string }) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from('phrases').delete().eq('id', id);
      if (error) throw error;
    },
    onMutate: async ({ id, trip_id }) => {
      const k = key(trip_id);
      await qc.cancelQueries({ queryKey: k });
      const prev = qc.getQueryData<Phrase[]>(k);
      qc.setQueryData<Phrase[]>(k, (old) => (old ?? []).filter((p) => p.id !== id));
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
