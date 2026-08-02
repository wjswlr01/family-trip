'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export type CommentAuthor = {
  id: string;
  nickname: string;
  color: string;
  avatar_url: string | null;
};

export type Comment = {
  id: string;
  place_id: string;
  author_id: string;
  body: string;
  created_at: string;
  /** 작성자 프로필이 지워진 경우를 위해 nullable — RLS 상 보통은 채워진다. */
  author: CommentAuthor | null;
};

const COLUMNS = 'id, place_id, author_id, body, created_at, author:profiles (id, nickname, color, avatar_url)';

export function useComments(placeId: string) {
  return useQuery<Comment[]>({
    queryKey: ['comments', placeId],
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('comments')
        .select(COLUMNS)
        .eq('place_id', placeId)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as Comment[];
    },
  });
}

type AddInput = {
  place_id: string;
  trip_id: string;
  body: string;
  author: CommentAuthor;
};

export function useAddComment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ place_id, body, author }: AddInput) => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('comments')
        .insert({ place_id, author_id: author.id, body })
        .select(COLUMNS)
        .single();
      if (error) throw error;
      return data as unknown as Comment;
    },
    onMutate: async ({ place_id, body, author }) => {
      const key = ['comments', place_id] as const;
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<Comment[]>(key);
      const optimistic: Comment = {
        // 서버 응답이 오면 통째로 교체되므로 충돌하지 않을 임시 id 면 충분하다.
        id: `pending-${Date.now()}`,
        place_id,
        author_id: author.id,
        body,
        created_at: new Date().toISOString(),
        author,
      };
      qc.setQueryData<Comment[]>(key, (old) => [...(old ?? []), optimistic]);
      return { prev, key };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(ctx.key, ctx.prev);
    },
    onSettled: (_data, _err, vars) => {
      qc.invalidateQueries({ queryKey: ['comments', vars.place_id] });
      qc.invalidateQueries({ queryKey: ['comment-summary', vars.trip_id] });
    },
  });
}

export function useDeleteComment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id }: { id: string; place_id: string; trip_id: string }) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from('comments').delete().eq('id', id);
      if (error) throw error;
    },
    onMutate: async ({ id, place_id }) => {
      const key = ['comments', place_id] as const;
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<Comment[]>(key);
      qc.setQueryData<Comment[]>(key, (old) => (old ?? []).filter((c) => c.id !== id));
      return { prev, key };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(ctx.key, ctx.prev);
    },
    onSettled: (_data, _err, vars) => {
      qc.invalidateQueries({ queryKey: ['comments', vars.place_id] });
      qc.invalidateQueries({ queryKey: ['comment-summary', vars.trip_id] });
    },
  });
}

export type CommentSummary = {
  count: number;
  /** 중복 없는 참여자, 먼저 쓴 순서. 카드의 AvatarStack 용. */
  members: { nickname: string; color: string; avatarUrl?: string | null }[];
};

/**
 * 저장·일정 카드에 붙일 코멘트 수와 참여자.
 * comments 에는 trip_id 가 없어 places 를 inner join 해 여행 단위로 한 번에 받는다.
 */
export function useCommentSummary(tripId: string | null | undefined) {
  return useQuery<Map<string, CommentSummary>>({
    queryKey: ['comment-summary', tripId],
    enabled: !!tripId,
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('comments')
        .select('place_id, author_id, author:profiles (nickname, color, avatar_url), place:places!inner (trip_id)')
        .eq('place.trip_id', tripId)
        .order('created_at', { ascending: true });
      if (error) throw error;

      type Row = {
        place_id: string;
        author_id: string;
        author: { nickname: string; color: string; avatar_url: string | null } | null;
      };

      const byPlace = new Map<string, CommentSummary>();
      const seen = new Map<string, Set<string>>();
      for (const row of (data ?? []) as unknown as Row[]) {
        const entry = byPlace.get(row.place_id) ?? { count: 0, members: [] };
        entry.count += 1;
        const authors = seen.get(row.place_id) ?? new Set<string>();
        if (row.author && !authors.has(row.author_id)) {
          authors.add(row.author_id);
          entry.members.push({
            nickname: row.author.nickname,
            color: row.author.color,
            avatarUrl: row.author.avatar_url,
          });
        }
        seen.set(row.place_id, authors);
        byPlace.set(row.place_id, entry);
      }
      return byPlace;
    },
  });
}
