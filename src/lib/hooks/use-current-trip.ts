'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export type Trip = {
  id: string;
  title: string;
  start_date: string; // YYYY-MM-DD
  end_date: string;
  cover_url: string | null;
  /** 실제 여행 인원. 앱 가입자 수와 다를 수 있다 (예산 1인당 계산 기준). */
  member_count: number;
  /** 예산 화면의 원화 환산 기준. 환율 API 대신 가족이 직접 정한다. */
  krw_per_aud: number;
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
        .select('id, title, start_date, end_date, cover_url, member_count, krw_per_aud')
        .order('start_date', { ascending: true })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

type TripPatch = Partial<Pick<Trip, 'member_count' | 'krw_per_aud' | 'cover_url'>>;

export function useUpdateTrip() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: TripPatch }) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from('trips').update(patch).eq('id', id);
      if (error) throw error;
    },
    onMutate: async ({ patch }) => {
      await qc.cancelQueries({ queryKey: ['current-trip'] });
      const prev = qc.getQueryData<Trip | null>(['current-trip']);
      qc.setQueryData<Trip | null>(['current-trip'], (old) => (old ? { ...old, ...patch } : old));
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev !== undefined) qc.setQueryData(['current-trip'], ctx.prev);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['current-trip'] });
    },
  });
}

/** 커버에 얹는 한 줄. 출발 전이면 D-142, 여행 중이면 Day N, 끝났으면 여행 완료. */
export function tripDday(trip: Trip, today: Date = new Date()): string {
  const start = parseDate(trip.start_date);
  const end = parseDate(trip.end_date);
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const days = (a: Date, b: Date) => Math.round((a.getTime() - b.getTime()) / 86_400_000);
  if (t < start) return `D-${days(start, t)}`;
  if (t > end) return '여행 완료';
  return `Day ${days(t, start)}`;
}

/** "2026.12.23 – 2027.1.1" */
export function tripDateRange(trip: Trip): string {
  const f = (iso: string) => {
    const d = parseDate(iso);
    return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
  };
  return `${f(trip.start_date)} – ${f(trip.end_date)}`;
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
