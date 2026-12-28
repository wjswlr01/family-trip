'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export type AlbumUploader = { nickname: string; color: string; avatar_url: string | null };

export type AlbumPhoto = {
  id: string;
  trip_id: string;
  day_no: number;
  drive_file_id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  uploaded_by: string;
  created_at: string;
  uploader: AlbumUploader | null;
};

export const ALBUM_COLUMNS =
  'id, trip_id, day_no, drive_file_id, file_name, mime_type, size_bytes, uploaded_by, created_at, uploader:profiles!album_photos_uploaded_by_fkey (nickname, color, avatar_url)';

export const albumKey = (tripId: string) => ['album', tripId] as const;

/**
 * 여행 전체 사진을 최신순으로 한 번에 받는다. Day 칩마다 개수를 보여야 해서 Day 별로
 * 나눠 받지 않는다 — 가족 여행 열흘치 행(id·이름 정도)이라 수백 건이어도 가볍다.
 */
export function useAlbumPhotos(tripId: string | null | undefined) {
  return useQuery<AlbumPhoto[]>({
    queryKey: albumKey(tripId ?? ''),
    enabled: !!tripId,
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      // Supabase 는 한 번에 최대 1000행만 준다. 나눠 받지 않으면 1000장을 넘는 순간
      // 오래된 사진부터 목록에서 사라져 "지워진 것처럼" 보인다 (실제로는 그대로 있다).
      const PAGE = 1000;
      const all: AlbumPhoto[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase
          .from('album_photos')
          .select(ALBUM_COLUMNS)
          .eq('trip_id', tripId)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(from, from + PAGE - 1);
        if (error) throw error;
        const rows = (data ?? []) as unknown as AlbumPhoto[];
        all.push(...rows);
        if (rows.length < PAGE) break;
      }
      return all;
    },
  });
}

export function useDeleteAlbumPhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id }: { id: string; tripId: string }) => {
      const res = await fetch(`/api/album/photos/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(await albumErrorMessage(res, '삭제하지 못했어요'));
    },
    onSuccess: (_d, { id, tripId }) => {
      qc.setQueryData<AlbumPhoto[]>(albumKey(tripId), (old) => old?.filter((p) => p.id !== id));
      qc.invalidateQueries({ queryKey: albumKey(tripId) });
      qc.invalidateQueries({ queryKey: ['activity', tripId] });
    },
  });
}

/** 사진 한 장을 다른 Day 로. 여러 장은 화면이 몇 장씩 나눠 부른다. */
export async function moveAlbumPhoto(id: string, dayNo: number): Promise<void> {
  const res = await fetch(`/api/album/photos/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ dayNo }),
  });
  if (!res.ok) throw new Error(await albumErrorMessage(res, '날짜를 옮기지 못했어요'));
}

/** 썸네일 프록시. retry 는 "처리 중" 재시도 때 브라우저가 실패 응답을 재사용하지 않게 붙인다. */
export function albumThumbUrl(id: string, size: 'grid' | 'view', retry = 0): string {
  return `/api/album/thumb?id=${encodeURIComponent(id)}&size=${size}${retry ? `&r=${retry}` : ''}`;
}

export function albumDownloadUrl(id: string): string {
  return `/api/album/download?id=${encodeURIComponent(id)}`;
}

/** 뷰어의 동영상 재생용 — 첨부가 아니라 바로 재생, 구간 요청 지원. */
export function albumPlayUrl(id: string): string {
  return `/api/album/download?id=${encodeURIComponent(id)}&inline=1`;
}

/** /api/album/* 실패 응답을 화면 문구로. */
export async function albumErrorMessage(res: Response, fallback: string): Promise<string> {
  const body = (await res.json().catch(() => null)) as { error?: string; reason?: string } | null;
  switch (body?.error) {
    case 'drive_not_configured':
      return '드라이브가 아직 연결되지 않았어요. 소유자에게 알려 주세요.';
    case 'drive_reconnect_required':
      return '드라이브 연결이 끊겼어요. 소유자가 다시 연결해야 해요.';
    case 'not_a_photo':
      return body.reason ?? '사진·동영상 파일만 올릴 수 있어요';
    case 'drive_file_missing':
      return '드라이브에서 파일을 찾지 못했어요';
    case 'not_owner':
      return '내가 올린 사진만 지울 수 있어요';
    default:
      return fallback;
  }
}
