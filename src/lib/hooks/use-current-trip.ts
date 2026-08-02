'use client';

import { useQuery } from '@tanstack/react-query';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export type Trip = {
  id: string;
  title: string;
  start_date: string; // YYYY-MM-DD
  end_date: string;
  cover_url: string | null;
};

/** MVP: 첫 trip 을 "현재 여행" 으로 간주. 스키마는 여러 trip 지원. */
export function useCurrentTrip() {
  return useQuery<Trip | null>({
    queryKey: ['current-trip'],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('trips')
        .select('id, title, start_date, end_date, cover_url')
        .order('start_date', { ascending: true })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

/** trip 의 Day N 목록. Day 0 = start_date(출국일). */
export function tripDays(trip: Trip): { day: number; date: Date; label: string }[] {
  const start = parseDate(trip.start_date);
  const end = parseDate(trip.end_date);
  const days: { day: number; date: Date; label: string }[] = [];
  const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
  for (let i = 0; ; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    if (d.getTime() > end.getTime()) break;
    days.push({
      day: i,
      date: d,
      label: `${d.getMonth() + 1}.${d.getDate()} ${WEEKDAYS[d.getDay()]}`,
    });
  }
  return days;
}

function parseDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1);
}
