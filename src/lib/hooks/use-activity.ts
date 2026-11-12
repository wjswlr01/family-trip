'use client';

import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

/**
 * 활동 알림 — 별도 activity 테이블을 만들지 않고 기존 테이블의 created_at 을 합친다.
 *
 * 이유:
 *  1) 지금까지 쌓인 행에도 created_by·created_at 이 이미 있어 과거 활동까지 그대로 보인다.
 *     별도 테이블은 도입 시점 이전 기록이 비어 있다.
 *  2) 활동을 쓰는 곳마다 두 번 insert 하게 되면 한쪽만 실패했을 때 조용히 어긋난다.
 *     원본 테이블이 유일한 사실이면 어긋날 자리가 없다.
 *  3) 가족 6명 규모라 다섯 번 조회해 30건으로 자르는 비용이 무의미하게 작다.
 *     이 규모를 넘어서면 그때 트리거로 activity 테이블을 채우면 된다 (이 훅만 갈아끼운다).
 */
export type ActivityKind = 'comment' | 'place' | 'itinerary' | 'wishlist' | 'booking' | 'album';

type Actor = { nickname: string; color: string; avatar_url: string | null };

export type ActivityItem = {
  /** 테이블이 달라 id 가 겹칠 수 있으므로 종류를 붙인다. */
  key: string;
  kind: ActivityKind;
  created_at: string;
  actor: Actor | null;
  actorId: string;
  /** 무엇에 한 일인지 — 장소명 또는 예약 제목. */
  target: string;
  /** 탭했을 때 갈 화면. */
  href: string;
  /** album: 한 줄로 묶인 사진 수와 그 Day. */
  count?: number;
  dayNo?: number;
};

/** 한 종류가 알림을 다 차지하지 않도록 각각 이만큼만 받아 합친다. */
const PER_TABLE = 30;
export const ACTIVITY_LIMIT = 30;

/**
 * 사진은 한 번에 수십 장씩 올라와 묶으면 몇 줄로 줄어든다. 묶기 전 행을 넉넉히 받는다.
 * 같은 사람이 같은 Day 에 이 간격 안으로 잇달아 올린 것은 한 줄로 묶는다 —
 * 오늘 12장, 내일 3장을 "15장" 한 줄로 합치지 않게 간격을 둔다.
 */
const ALBUM_ROWS = 300;
const ALBUM_GROUP_GAP_MS = 30 * 60 * 1000;

export function useActivity(tripId: string | null | undefined) {
  return useQuery<ActivityItem[]>({
    queryKey: ['activity', tripId],
    enabled: !!tripId,
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      const actor = 'actor:profiles (nickname, color, avatar_url)';

      const [comments, places, items, wishlist, bookings, album] = await Promise.all([
        // comments·place_wishlist 에는 trip_id 가 없어 places 를 inner join 해 여행으로 좁힌다.
        supabase
          .from('comments')
          .select(`id, created_at, author_id, place_id, author:profiles (nickname, color, avatar_url), place:places!inner (name, trip_id)`)
          .eq('place.trip_id', tripId)
          .order('created_at', { ascending: false })
          .limit(PER_TABLE),
        supabase
          .from('places')
          .select(`id, name, created_at, created_by, ${actor}!places_created_by_fkey`)
          .eq('trip_id', tripId)
          .order('created_at', { ascending: false })
          .limit(PER_TABLE),
        supabase
          .from('itinerary_items')
          .select(`id, created_at, created_by, place_id, day_no, ${actor}!itinerary_items_created_by_fkey, place:places (name)`)
          .eq('trip_id', tripId)
          .order('created_at', { ascending: false })
          .limit(PER_TABLE),
        supabase
          .from('place_wishlist')
          .select(`id, text, created_at, created_by, place_id, ${actor}!place_wishlist_created_by_fkey, place:places!inner (name, trip_id)`)
          .eq('place.trip_id', tripId)
          .order('created_at', { ascending: false })
          .limit(PER_TABLE),
        supabase
          .from('bookings')
          .select(`id, title, created_at, created_by, ${actor}!bookings_created_by_fkey`)
          .eq('trip_id', tripId)
          .order('created_at', { ascending: false })
          .limit(PER_TABLE),
        supabase
          .from('album_photos')
          .select(`id, created_at, uploaded_by, day_no, ${actor}!album_photos_uploaded_by_fkey`)
          .eq('trip_id', tripId)
          .order('created_at', { ascending: false })
          .limit(ALBUM_ROWS),
      ]);

      for (const r of [comments, places, items, wishlist, bookings]) {
        if (r.error) throw r.error;
      }
      // 앨범은 나중에 붙은 표라(0020) 마이그레이션 전이면 없다. 그것 때문에 알림 전체를
      // 비우지 않는다.
      if (album.error) console.warn('[activity] album_photos:', album.error.message);

      type Row = {
        id: string;
        created_at: string;
        author_id?: string;
        created_by?: string;
        place_id?: string;
        name?: string;
        title?: string;
        text?: string;
        day_no?: number;
        author?: Actor | null;
        actor?: Actor | null;
        place?: { name: string } | null;
      };

      const rows = (r: { data: unknown }) => (r.data ?? []) as unknown as Row[];

      const merged: ActivityItem[] = [
        ...rows(comments).map((r) => ({
          key: `comment:${r.id}`,
          kind: 'comment' as const,
          created_at: r.created_at,
          actor: r.author ?? null,
          actorId: r.author_id ?? '',
          target: r.place?.name ?? '장소',
          href: `/places/${r.place_id}`,
        })),
        ...rows(places).map((r) => ({
          key: `place:${r.id}`,
          kind: 'place' as const,
          created_at: r.created_at,
          actor: r.actor ?? null,
          actorId: r.created_by ?? '',
          target: r.name ?? '장소',
          href: `/places/${r.id}`,
        })),
        ...rows(items).map((r) => ({
          key: `itinerary:${r.id}`,
          kind: 'itinerary' as const,
          created_at: r.created_at,
          actor: r.actor ?? null,
          actorId: r.created_by ?? '',
          target: r.place?.name ?? '장소',
          href: `/places/${r.place_id}`,
        })),
        ...rows(wishlist).map((r) => ({
          key: `wishlist:${r.id}`,
          kind: 'wishlist' as const,
          created_at: r.created_at,
          actor: r.actor ?? null,
          actorId: r.created_by ?? '',
          target: r.place?.name ?? '장소',
          href: `/places/${r.place_id}`,
        })),
        ...groupAlbum(album.error ? [] : ((album.data ?? []) as unknown as AlbumRow[])),
        ...rows(bookings).map((r) => ({
          key: `booking:${r.id}`,
          kind: 'booking' as const,
          created_at: r.created_at,
          actor: r.actor ?? null,
          actorId: r.created_by ?? '',
          // 예약은 전용 화면이 없어 홈의 예약 섹션으로 보낸다.
          target: r.title ?? '예약',
          href: '/home',
        })),
      ];

      merged.sort((a, b) => b.created_at.localeCompare(a.created_at));
      return merged.slice(0, ACTIVITY_LIMIT);
    },
  });
}

type AlbumRow = {
  id: string;
  created_at: string;
  uploaded_by: string;
  day_no: number;
  actor: Actor | null;
};

/** 최신순 사진 행을 "같은 사람 · 같은 Day · 잇달아" 단위로 묶는다. 묶음 시각은 가장 최근 장. */
function groupAlbum(list: AlbumRow[]): ActivityItem[] {
  const out: ActivityItem[] = [];
  let prev: AlbumRow | null = null;
  for (const r of list) {
    const last = out[out.length - 1];
    const continues =
      last &&
      prev &&
      prev.uploaded_by === r.uploaded_by &&
      prev.day_no === r.day_no &&
      Date.parse(prev.created_at) - Date.parse(r.created_at) <= ALBUM_GROUP_GAP_MS;
    if (continues) {
      last.count = (last.count ?? 1) + 1;
    } else {
      out.push({
        key: `album:${r.id}`,
        kind: 'album',
        created_at: r.created_at,
        actor: r.actor ?? null,
        actorId: r.uploaded_by,
        target: `Day ${r.day_no}`,
        href: `/album?day=${r.day_no}`,
        count: 1,
        dayNo: r.day_no,
      });
    }
    prev = r;
  }
  return out;
}

/** 을/를 — 받침이 있으면 "을". 한글이 아니면(영문 상호) 받침 없는 쪽으로 읽는다. */
function objectJosa(word: string): string {
  const last = word.trim().slice(-1);
  const code = last.charCodeAt(0);
  if (code < 0xac00 || code > 0xd7a3) return '를';
  return (code - 0xac00) % 28 === 0 ? '를' : '을';
}

/** "성준님이 Bar Totti's 에 코멘트를 남겼어요" 의 뒷부분 (닉네임 뒤). */
export function activityText(item: ActivityItem): string {
  const t = item.target;
  switch (item.kind) {
    case 'comment':
      return `${t} 에 코멘트를 남겼어요`;
    case 'place':
      return `${t}${objectJosa(t)} 저장했어요`;
    case 'itinerary':
      return `${t}${objectJosa(t)} 일정에 넣었어요`;
    case 'wishlist':
      return `${t} 에 먹을것을 추가했어요`;
    case 'booking':
      return `${t} 예약을 등록했어요`;
    case 'album':
      return `Day ${item.dayNo}에 사진 ${item.count ?? 1}장을 올렸어요`;
  }
}

/**
 * 마지막으로 알림을 본 시각. 기기의 localStorage 에 둔다 —
 * 읽음 상태는 사람마다 다르고 기기마다 달라도 무해해서 마이그레이션까지 할 값이 아니다.
 * react-query 로 감싸는 이유는 effect 안에서 setState 하지 않고 서버 렌더와 어긋나지 않게 읽기 위함.
 */
function seenKey(tripId: string) {
  return `activity-seen:${tripId}`;
}

export function useActivitySeen(tripId: string | null | undefined) {
  return useQuery<string | null>({
    queryKey: ['activity-seen', tripId],
    enabled: !!tripId,
    staleTime: Infinity,
    queryFn: () => localStorage.getItem(seenKey(tripId!)),
  });
}

export function useMarkActivitySeen(tripId: string | null | undefined) {
  const qc = useQueryClient();
  return useCallback(() => {
    if (!tripId) return;
    const now = new Date().toISOString();
    localStorage.setItem(seenKey(tripId), now);
    qc.setQueryData(['activity-seen', tripId], now);
  }, [qc, tripId]);
}
