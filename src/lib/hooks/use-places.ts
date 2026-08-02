'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import {
  placeExtras,
  DETAILS_VERSION,
  type Amenities,
  type OpeningHours,
  type PlaceExtras,
  type PlaceReview,
} from '@/lib/places/api';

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
  user_rating_count: number | null;
  photo_ref: string | null;
  /** 0008 이후 저장분만 채워진다. 없으면 photo_ref 한 장만 쓴다. */
  photo_refs: string[] | null;
  opening_hours: OpeningHours | null;
  details_synced_at: string | null;
  /** 채워 넣은 필드 집합의 버전. DETAILS_VERSION 보다 낮으면 상세 진입 시 1회 재동기화. */
  details_version: number;
  current_opening_hours: OpeningHours | null;
  editorial_summary: string | null;
  phone: string | null;
  website_uri: string | null;
  price_level: string | null;
  amenities: Amenities | null;
  reviews: PlaceReview[] | null;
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

/** 상세 화면 단건 조회 — 저장 목록을 아직 안 받아온 상태로 진입할 수 있다. */
export function usePlace(placeId: string) {
  return useQuery<SavedPlace>({
    queryKey: ['place', placeId],
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('places')
        .select('*')
        .eq('id', placeId)
        .single();
      if (error) throw error;
      return data as SavedPlace;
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
  user_rating_count: number | null;
  photo_ref: string | null;
  photo_refs: string[];
  opening_hours: OpeningHours | null;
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

/** 메모 편집 등 단일 장소 수정. */
export function useUpdatePlace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      tripId: string;
      patch: Partial<Pick<SavedPlace, 'memo' | 'category'>>;
    }) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from('places').update(patch).eq('id', id);
      if (error) throw error;
    },
    onSuccess: (_data, { id, tripId }) => {
      qc.invalidateQueries({ queryKey: ['place', id] });
      qc.invalidateQueries({ queryKey: ['places', tripId] });
    },
  });
}

/**
 * 상세 화면 전용 필드(사진 10장·리뷰·편의정보·연락처)를 채운다.
 *
 * 조회 조건은 details_version < DETAILS_VERSION — 즉 필드 집합이 바뀔 때마다
 * 장소당 딱 한 번이다. "opening_hours 가 null 인가" 로는 재조회를 막을 수 없다
 * (영업시간이 애초에 없는 공원 같은 장소가 있다).
 */
export function useSyncPlaceDetails(place: SavedPlace | undefined) {
  const qc = useQueryClient();
  const needsSync = !!place && (place.details_version ?? 0) < DETAILS_VERSION;
  const placeId = place?.id;
  const googlePlaceId = place?.google_place_id;
  const tripId = place?.trip_id;

  return useQuery<PlaceExtras>({
    queryKey: ['place-extras', placeId, DETAILS_VERSION],
    enabled: needsSync,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const extras = await placeExtras(googlePlaceId!);
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase
        .from('places')
        .update({
          photo_refs: extras.photoNames,
          opening_hours: extras.openingHours,
          current_opening_hours: extras.currentOpeningHours,
          rating: extras.rating,
          user_rating_count: extras.userRatingCount,
          editorial_summary: extras.editorialSummary,
          phone: extras.phone,
          website_uri: extras.websiteUri,
          price_level: extras.priceLevel,
          amenities: extras.amenities,
          reviews: extras.reviews,
          details_synced_at: new Date().toISOString(),
          details_version: DETAILS_VERSION,
        })
        .eq('id', placeId!);
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ['place', placeId] });
      qc.invalidateQueries({ queryKey: ['places', tripId] });
      return extras;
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
