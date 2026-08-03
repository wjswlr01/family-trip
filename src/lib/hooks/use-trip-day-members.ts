'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

/** 기본 인원과 다른 날만 행이 있다. 없는 날은 trips.member_count 를 쓴다. */
export type TripDayMember = {
  trip_id: string;
  day_no: number;
  member_count: number;
};

const key = (tripId: string | null | undefined) => ['trip-day-members', tripId] as const;

export function useTripDayMembers(tripId: string | null | undefined) {
  return useQuery<Map<number, number>>({
    queryKey: key(tripId),
    enabled: !!tripId,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('trip_day_members')
        .select('trip_id, day_no, member_count')
        .eq('trip_id', tripId);
      if (error) throw error;
      return new Map((data as TripDayMember[]).map((r) => [r.day_no, r.member_count]));
    },
  });
}

/** memberCount 가 null 이면 그 날의 예외를 지워 기본 인원으로 되돌린다. */
export function useSetTripDayMembers() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      tripId,
      dayNo,
      memberCount,
    }: {
      tripId: string;
      dayNo: number;
      memberCount: number | null;
    }) => {
      const supabase = createSupabaseBrowserClient();
      if (memberCount === null) {
        const { error } = await supabase
          .from('trip_day_members')
          .delete()
          .eq('trip_id', tripId)
          .eq('day_no', dayNo);
        if (error) throw error;
        return;
      }
      const { error } = await supabase.from('trip_day_members').upsert(
        { trip_id: tripId, day_no: dayNo, member_count: memberCount },
        { onConflict: 'trip_id,day_no' },
      );
      if (error) throw error;
    },
    onMutate: async ({ tripId, dayNo, memberCount }) => {
      const k = key(tripId);
      await qc.cancelQueries({ queryKey: k });
      const prev = qc.getQueryData<Map<number, number>>(k);
      qc.setQueryData<Map<number, number>>(k, (old) => {
        const next = new Map(old ?? []);
        if (memberCount === null) next.delete(dayNo);
        else next.set(dayNo, memberCount);
        return next;
      });
      return { prev, k };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(ctx.k, ctx.prev);
    },
    onSettled: (_d, _e, vars) => {
      qc.invalidateQueries({ queryKey: key(vars.tripId) });
    },
  });
}
