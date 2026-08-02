import Link from 'next/link';
import { UserRound } from 'lucide-react';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function HomePage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from('profiles')
    .select('nickname, color')
    .eq('id', user!.id)
    .maybeSingle();

  const nickname = profile?.nickname ?? '가족';

  return (
    <div className="flex flex-col gap-6 px-5 py-6">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-xs text-zinc-500">환영합니다</p>
          <h1 className="text-2xl font-semibold text-zinc-900">
            {nickname} 님
          </h1>
        </div>
        <Link
          href="/profile"
          aria-label="내 프로필"
          className="grid h-11 w-11 place-items-center rounded-full border border-zinc-200 bg-white text-zinc-700"
          style={profile?.color ? { borderColor: profile.color, color: profile.color } : undefined}
        >
          <UserRound className="h-5 w-5" />
        </Link>
      </header>

      <section className="rounded-2xl border border-dashed border-zinc-300 bg-white p-5 text-center text-sm text-zinc-500">
        Phase 5 에서 여행 커버 · D-day · 가족 아바타 · 예약함 · 오늘/다음 일정이 조립됩니다.
      </section>
    </div>
  );
}
