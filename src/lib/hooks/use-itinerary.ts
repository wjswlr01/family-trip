'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type { PlaceCategory } from './use-places';

export type ItineraryItem = {
  id: string;
  trip_id: string;
  place_id: string;
  day_no: number;
  time: string; // "HH:mm:ss" (Postgres time)
  sort_hint: number;
  /** 그날 그 장소에서 무엇을 할지 적는 메모. 장소가 아니라 배치에 붙는다. */
  note: string | null;
  created_by: string;
  created_at: string;
  place: {
    id: string;
    name: string;
    address: string | null;
    lat: number;
    lng: number;
    rating: number | null;
    user_rating_count: number | null;
    google_place_id: string;
    category: PlaceCategory;
    photo_ref: string | null;
  };
};

/** 조회와 insert 응답이 같은 모양이어야 하므로 한 곳에서 관리한다. */
const SELECT =
  'id, trip_id, place_id, day_no, time, sort_hint, note, created_by, created_at, place:places (id, name, address, lat, lng, rating, user_rating_count, google_place_id, category, photo_ref)';

export function useItinerary(tripId: string | null | undefined) {
  return useQuery<ItineraryItem[]>({
    queryKey: ['itinerary', tripId],
    enabled: !!tripId,
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('itinerary_items')
        .select(SELECT)
        .eq('trip_id', tripId)
        .order('day_no', { ascending: true })
        .order('time', { ascending: true })
        .order('sort_hint', { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as ItineraryItem[];
    },
  });
}

// -------- optimistic mutations --------

type AddInput = {
  trip_id: string;
  place_id: string;
  day_no: number;
  time: string; // "HH:mm"
  created_by: string;
};

export function useAddItineraryItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: AddInput) => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('itinerary_items')
        .insert({ ...input, time: normalizeTime(input.time) })
        .select(SELECT)
        .single();
      if (error) throw error;
      return data as unknown as ItineraryItem;
    },
    onSettled: (_data, _err, vars) => {
      qc.invalidateQueries({ queryKey: ['itinerary', vars.trip_id] });
    },
  });
}

type UpdateInput = {
  id: string;
  trip_id: string;
  patch: Partial<{ day_no: number; time: string; sort_hint: number; note: string | null }>;
};

export function useUpdateItineraryItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: UpdateInput) => {
      const supabase = createSupabaseBrowserClient();
      const norm =
        patch.time !== undefined ? { ...patch, time: normalizeTime(patch.time) } : patch;
      const { error } = await supabase.from('itinerary_items').update(norm).eq('id', id);
      if (error) throw error;
    },
    onMutate: async ({ id, trip_id, patch }) => {
      const key = ['itinerary', trip_id] as const;
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<ItineraryItem[]>(key);
      qc.setQueryData<ItineraryItem[]>(key, (old) =>
        (old ?? []).map((it) =>
          it.id === id
            ? {
                ...it,
                ...('day_no' in patch ? { day_no: patch.day_no! } : {}),
                ...('time' in patch ? { time: normalizeTime(patch.time!) + ':00' } : {}),
                ...('sort_hint' in patch ? { sort_hint: patch.sort_hint! } : {}),
                ...('note' in patch ? { note: patch.note ?? null } : {}),
              }
            : it,
        ),
      );
      return { prev, key };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(ctx.key, ctx.prev);
    },
    onSettled: (_data, _err, vars) => {
      qc.invalidateQueries({ queryKey: ['itinerary', vars.trip_id] });
    },
  });
}

export function useDeleteItineraryItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id }: { id: string; trip_id: string }) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from('itinerary_items').delete().eq('id', id);
      if (error) throw error;
    },
    onMutate: async ({ id, trip_id }) => {
      const key = ['itinerary', trip_id] as const;
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<ItineraryItem[]>(key);
      qc.setQueryData<ItineraryItem[]>(key, (old) => (old ?? []).filter((it) => it.id !== id));
      return { prev, key };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(ctx.key, ctx.prev);
    },
    onSettled: (_data, _err, vars) => {
      qc.invalidateQueries({ queryKey: ['itinerary', vars.trip_id] });
    },
  });
}

/** "HH:mm" 또는 "HH:mm:ss" → "HH:mm" 로 정규화. Postgres time 은 seconds 옵션. */
function normalizeTime(t: string): string {
  const m = /^(\d{1,2}):(\d{2})(:\d{2})?$/.exec(t.trim());
  if (!m) throw new Error(`잘못된 시간 형식: ${t}`);
  const h = String(Number(m[1])).padStart(2, '0');
  return `${h}:${m[2]}`;
}
