import Link from 'next/link';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { Avatar } from '@/components/ui';
import { BookingsSection } from './bookings-section';
import { BudgetSection } from './budget-section';
import { MemberCountRow } from './member-count-row';

export default async function HomePage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from('profiles')
    .select('nickname, color, avatar_url')
    .eq('id', user!.id)
    .maybeSingle();

  const nickname = profile?.nickname ?? '가족';
  const color = profile?.color ?? '#378ADD';

  return (
    <div className="flex flex-col gap-5 px-6 py-6">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-caption text-text-muted">환영합니다</p>
          <h1 className="text-title-lg font-semibold text-text">{nickname} 님</h1>
        </div>
        <Link href="/profile" aria-label="내 프로필">
          <Avatar
            nickname={nickname}
            color={color}
            avatarUrl={profile?.avatar_url}
            size="lg"
          />
        </Link>
      </header>

      <MemberCountRow />

      <BudgetSection />

      <BookingsSection userId={user!.id} />

      <section className="rounded-card border border-dashed border-hairline bg-card p-5 text-center text-body-sm text-text-muted">
        Phase 5 에서 여행 커버 · D-day · 가족 아바타 · 오늘/다음 일정이 조립됩니다.
      </section>
    </div>
  );
}
