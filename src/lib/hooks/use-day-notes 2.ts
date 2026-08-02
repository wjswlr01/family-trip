'use client';

import { useQuery } from '@tanstack/react-query';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export type DayNote = {
  id: string;
  trip_id: string;
  day_no: number;
  body: string;
};

/** Day 별 개요 메모. 실제 방문지가 채워지기 전까지 그 날의 뼈대를 보여준다. */
export function useDayNotes(tripId: string | null | undefined) {
  return useQuery<Map<number, string>>({
    queryKey: ['day-notes', tripId],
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
