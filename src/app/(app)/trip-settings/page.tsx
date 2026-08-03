import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { DayMembersSection } from './day-members-section';
import { MemberCountRow } from './member-count-row';

/**
 * 여행 설정 — 여행 단위 값을 두는 곳. 마이페이지가 "나" 라면 여기는 "이 여행".
 * 홈 커버의 톱니 아이콘으로 들어온다 (홈은 보는 화면이라 설정을 얹지 않는다).
 */
export default async function TripSettingsPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  return (
    <div className="flex flex-col pb-[calc(var(--spacing-tabbar)+24px)]">
      <header className="sticky top-0 z-20 flex items-center gap-1 border-b border-hairline bg-card px-2 py-2">
        <Link
          href="/home"
          aria-label="뒤로"
          className="grid h-11 w-11 flex-none place-items-center rounded-button text-text"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={1.5} />
        </Link>
        <h1 className="min-w-0 flex-1 truncate pr-3 text-body-lg font-semibold text-text">
          여행 설정
        </h1>
      </header>

      <div className="flex flex-col gap-5 px-6 py-6">
        <MemberCountRow />
        <DayMembersSection />
        <p className="text-body-sm text-text-muted">환율은 예산 화면에서 바꿉니다.</p>
      </div>
    </div>
  );
}
