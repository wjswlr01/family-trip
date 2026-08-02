'use client';

import { useQuery } from '@tanstack/react-query';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type { CommentAuthor } from './use-comments';

/** 낙관적 코멘트를 그리려면 내 닉네임·색이 클라이언트에 있어야 한다. */
export function useMyProfile(userId: string) {
  return useQuery<CommentAuthor>({
    queryKey: ['profile', userId],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('profiles')
        .select('id, nickname, color, avatar_url')
        .eq('id', userId)
        .single();
      if (error) throw error;
      return data as CommentAuthor;
    },
  });
}
