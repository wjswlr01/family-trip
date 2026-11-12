import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { AlbumView } from './album-view';

/**
 * 앨범 탭. ?day=N 으로 들어오면 그 Day 를 연다 (홈 활동 알림의 "Day 2 에 사진 12장").
 * 같은 화면에서 day 만 바뀌어도 선택이 따라가도록 key 로 다시 그린다.
 */
export default async function AlbumPage({
  searchParams,
}: {
  searchParams: Promise<{ day?: string }>;
}) {
  const { day } = await searchParams;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: me } = await supabase
    .from('profiles')
    .select('nickname, color, avatar_url')
    .eq('id', user.id)
    .single();

  const requested = day !== undefined && /^\d+$/.test(day) ? Number(day) : null;

  return (
    <AlbumView
      key={requested ?? 'default'}
      me={{
        id: user.id,
        nickname: me?.nickname ?? '나',
        color: me?.color ?? 'var(--color-text-muted)',
        avatar_url: me?.avatar_url ?? null,
      }}
      requestedDay={requested}
    />
  );
}
