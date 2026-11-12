import 'server-only';
import { NextResponse } from 'next/server';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { DriveApiError, DriveAuthError } from '@/lib/drive/client';
import { DriveNotConfiguredError } from '@/lib/drive/env';

/** /api/album/* 공통. 실패 응답은 전부 no-store — 재연결·재시도 후 바로 다시 받아야 한다. */

export function fail(status: number, error: string, extra: Record<string, unknown> = {}): Response {
  return NextResponse.json({ error, ...extra }, { status, headers: { 'Cache-Control': 'no-store' } });
}

/** 드라이브 쪽 예외를 화면이 구분할 수 있는 응답으로. */
export function failFromError(e: unknown): Response {
  if (e instanceof DriveNotConfiguredError) return fail(503, 'drive_not_configured');
  // refresh token 만료·철회 — 소유자가 /admin/drive-connect 에서 다시 승인해야 한다.
  if (e instanceof DriveAuthError) return fail(503, 'drive_reconnect_required');
  if (e instanceof DriveApiError) {
    console.error('[album]', e.message);
    return fail(502, 'drive_error', { status: e.status });
  }
  console.error('[album]', e);
  return fail(500, 'internal_error');
}

/** 로그인한 요청자 세션. 프록시가 이미 막지만 RLS 를 요청자 권한으로 태우려면 어차피 필요하다. */
export async function requireUser(): Promise<
  { supabase: SupabaseClient; user: User } | { response: Response }
> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { response: fail(401, 'unauthorized') };
  return { supabase, user };
}

export type AlbumTrip = { id: string; title: string; start_date: string; end_date: string };

export async function loadTrip(supabase: SupabaseClient, tripId: unknown): Promise<AlbumTrip | null> {
  if (typeof tripId !== 'string' || !tripId) return null;
  const { data } = await supabase
    .from('trips')
    .select('id, title, start_date, end_date')
    .eq('id', tripId)
    .maybeSingle();
  return (data as AlbumTrip | null) ?? null;
}

/** Day 0 = start_date … 마지막 Day = end_date. */
export function isValidDay(trip: AlbumTrip, dayNo: unknown): dayNo is number {
  if (typeof dayNo !== 'number' || !Number.isInteger(dayNo) || dayNo < 0) return false;
  const days =
    Math.round((Date.parse(trip.end_date) - Date.parse(trip.start_date)) / 86_400_000) + 1;
  return dayNo < days;
}
