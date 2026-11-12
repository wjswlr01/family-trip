import { createSupabaseServerClient } from '@/lib/supabase/server';
import { BookingsSection } from './bookings-section';
import { BudgetSection } from './budget-section';
import { FamilyRow, type FamilyMember } from './family-row';
import { NextSchedule } from './next-schedule';
import { PrepSections } from './prep-sections';
import { TripCover } from './trip-cover';

export default async function HomePage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: members } = await supabase
    .from('profiles')
    .select('id, nickname, color, avatar_url')
    .order('created_at', { ascending: true });

  // 커버가 full-bleed 라서 좌우 여백은 컨테이너가 아니라 각 섹션이 가진다.
  return (
    <div className="flex flex-col gap-5 pb-6">
      <TripCover myId={user!.id} />
      <FamilyRow members={(members ?? []) as FamilyMember[]} myId={user!.id} />
      <NextSchedule />
      <BookingsSection userId={user!.id} />
      <BudgetSection />
      <PrepSections userId={user!.id} members={(members ?? []) as FamilyMember[]} />
    </div>
  );
}
