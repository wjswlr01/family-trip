'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export type DayNote = {
  id: string;
  trip_id: string;
  day_no: number;
  body: string;
};

const key = (tripId: string | null | undefined) => ['day-notes', tripId] as const;

/** Day 별 개요 메모. 실제 방문지가 채워지기 전까지 그 날의 뼈대를 보여준다. */
export function useDayNotes(tripId: string | null | undefined) {
  return useQuery<Map<number, string>>({
    queryKey: key(tripId),
    enabled: !!tripId,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('day_notes')
        .select('id, trip_id, day_no, body')
        .eq('trip_id', tripId);
      if (error) throw error;
      return new Map((data as DayNote[]).map((n) => [n.day_no, n.body]));
    },
  });
}

/** 빈 문자열로 저장하면 그 날의 메모를 지운다 — 별도 삭제 버튼을 두지 않는다. */
export function useUpsertDayNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      tripId,
      dayNo,
      body,
      userId,
    }: {
      tripId: string;
      dayNo: number;
      body: string;
      userId: string;
    }) => {
      const supabase = createSupabaseBrowserClient();
      const text = body.trim();
      if (!text) {
        const { error } = await supabase
          .from('day_notes')
          .delete()
          .eq('trip_id', tripId)
          .eq('day_no', dayNo);
        if (error) throw error;
        return;
      }
      // created_by 는 NOT NULL 이라 갱신 때도 넣어야 한다 — 사실상 "마지막에 고친 사람".
      const { error } = await supabase.from('day_notes').upsert(
        { trip_id: tripId, day_no: dayNo, body: text, created_by: userId },
        { onConflict: 'trip_id,day_no' },
      );
      if (error) throw error;
    },
    onMutate: async ({ tripId, dayNo, body }) => {
      const k = key(tripId);
      await qc.cancelQueries({ queryKey: k });
      const prev = qc.getQueryData<Map<number, string>>(k);
      qc.setQueryData<Map<number, string>>(k, (old) => {
        const next = new Map(old ?? []);
        const text = body.trim();
        if (text) next.set(dayNo, text);
        else next.delete(dayNo);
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
