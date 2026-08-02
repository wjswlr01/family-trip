'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type { BookingType } from '@/components/ui';
import type { Currency } from '@/lib/money';

export type Booking = {
  id: string;
  trip_id: string;
  type: BookingType;
  title: string;
  start_at: string;
  end_at: string | null;
  ref_no: string | null;
  link_url: string | null;
  voucher_path: string | null;
  /** 아직 예약 전이면 null — 예산 합계에서 "미정" 으로 빠진다. */
  amount: number | null;
  currency: Currency;
  /** "1인당", "총액", "보증금 별도" 같은 금액의 단서. */
  amount_note: string | null;
  created_by: string;
  created_at: string;
};

const COLUMNS =
  'id, trip_id, type, title, start_at, end_at, ref_no, link_url, voucher_path, amount, currency, amount_note, created_by, created_at';

export function useBookings(tripId: string | null | undefined) {
  return useQuery<Booking[]>({
    queryKey: ['bookings', tripId],
    enabled: !!tripId,
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('bookings')
        .select(COLUMNS)
        .eq('trip_id', tripId)
        .order('start_at', { ascending: true });
      if (error) throw error;
      return (data ?? []) as Booking[];
    },
  });
}

export type BookingDraft = {
  type: BookingType;
  title: string;
  start_at: string;
  end_at: string | null;
  ref_no: string | null;
  link_url: string | null;
  voucher_path: string | null;
  amount: number | null;
  currency: Currency;
  amount_note: string | null;
};

export function useCreateBooking() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: BookingDraft & { trip_id: string; created_by: string }) => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase.from('bookings').insert(input).select(COLUMNS).single();
      if (error) throw error;
      return data as Booking;
    },
    onSettled: (_d, _e, vars) => {
      qc.invalidateQueries({ queryKey: ['bookings', vars.trip_id] });
    },
  });
}

export function useUpdateBooking() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; trip_id: string; patch: BookingDraft }) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from('bookings').update(patch).eq('id', id);
      if (error) throw error;
    },
    onSettled: (_d, _e, vars) => {
      qc.invalidateQueries({ queryKey: ['bookings', vars.trip_id] });
    },
  });
}

export function useDeleteBooking() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id }: { id: string; trip_id: string }) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from('bookings').delete().eq('id', id);
      if (error) throw error;
    },
    onMutate: async ({ id, trip_id }) => {
      const key = ['bookings', trip_id] as const;
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<Booking[]>(key);
      qc.setQueryData<Booking[]>(key, (old) => (old ?? []).filter((b) => b.id !== id));
      return { prev, key };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(ctx.key, ctx.prev);
    },
    onSettled: (_d, _e, vars) => {
      qc.invalidateQueries({ queryKey: ['bookings', vars.trip_id] });
    },
  });
}

/** vouchers 는 private 버킷 — 볼 때마다 짧은 수명의 서명 URL 을 발급한다. */
export async function createVoucherSignedUrl(path: string): Promise<string> {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.storage.from('vouchers').createSignedUrl(path, 60);
  if (error) throw error;
  return data.signedUrl;
}

export async function uploadVoucher(tripId: string, file: File): Promise<string> {
  const supabase = createSupabaseBrowserClient();
  const ext = file.name.split('.').pop()?.toLowerCase() || 'pdf';
  const path = `${tripId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from('vouchers')
    .upload(path, file, { contentType: file.type || undefined });
  if (error) throw error;
  return path;
}

export async function removeVoucher(path: string): Promise<void> {
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.storage.from('vouchers').remove([path]);
  if (error) throw error;
}

// -------- 벽시계 시각 변환 --------
// start_at/end_at 은 timestamptz 지만 항상 UTC 오프셋으로 "현지 벽시계" 를 담는다.
// (근거: supabase/migrations/0004_seed_trip.sql 상단 주석)
// 따라서 읽고 쓸 때 브라우저 타임존을 절대 거치지 않고 UTC 필드만 사용한다.

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** DB ISO → <input type="datetime-local"> 값 ("YYYY-MM-DDTHH:mm") */
export function isoToLocalInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}T${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

/** <input type="datetime-local"> 값 → DB ISO (UTC 오프셋 고정) */
export function localInputToIso(v: string): string | null {
  if (!v) return null;
  return `${v}:00+00:00`;
}

/** "12.24(목) 14:00" */
export function formatWallClock(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getUTCMonth() + 1}.${d.getUTCDate()}(${WEEKDAYS[d.getUTCDay()]}) ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

export function formatBookingRange(start: string, end: string | null): string {
  return end ? `${formatWallClock(start)} → ${formatWallClock(end)}` : formatWallClock(start);
}

function p(n: number): string {
  return String(n).padStart(2, '0');
}
