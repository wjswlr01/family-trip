'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export type PlaceCategory = 'food' | 'cafe' | 'sight' | 'etc';

export type SavedPlace = {
  id: string;
  trip_id: string;
  google_place_id: string;
  name: string;
  lat: number;
  lng: number;
  address: string | null;
  rating: number | null;
  photo_ref: string | null;
  category: PlaceCategory;
  memo: string | null;
  created_by: string;
  created_at: string;
};

export function usePlaces(tripId: string | null | undefined) {
  return useQuery<SavedPlace[]>({
    queryKey: ['places', tripId],
    enabled: !!tripId,
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('places')
        .select('*')
        .eq('trip_id', tripId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as SavedPlace[];
    },
  });
}

export type SavePlaceInput = {
  trip_id: string;
  google_place_id: string;
  name: string;
  lat: number;
  lng: number;
  address: string | null;
  rating: number | null;
  photo_ref: string | null;
  category: PlaceCategory;
  memo: string | null;
  created_by: string;
};

/**
 * 같은 (trip_id, google_place_id) 조합이 이미 있으면 갱신, 없으면 삽입.
 * 스키마의 unique(trip_id, google_place_id) 를 이용한 upsert.
 */
export function useSavePlace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: SavePlaceInput): Promise<SavedPlace> => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('places')
        .upsert(input, { onConflict: 'trip_id,google_place_id' })
        .select('*')
        .single();
      if (error) throw error;
      return data as SavedPlace;
    },
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: ['places', variables.trip_id] });
    },
  });
}

export function useDeletePlace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, tripId }: { id: string; tripId: string }) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from('places').delete().eq('id', id);
      if (error) throw error;
      return { id, tripId };
    },
    onMutate: async ({ id, tripId }) => {
      const key = ['places', tripId] as const;
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<SavedPlace[]>(key);
      qc.setQueryData<SavedPlace[]>(key, (old) => (old ?? []).filter((p) => p.id !== id));
      return { prev, key };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(ctx.key, ctx.prev);
    },
    onSettled: (_data, _err, vars) => {
      qc.invalidateQueries({ queryKey: ['places', vars.tripId] });
    },
  });
}
