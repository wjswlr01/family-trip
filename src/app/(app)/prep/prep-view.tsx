'use client';

import type { FamilyMember } from '@/app/(app)/home/family-row';
import { PackingSection } from '@/components/prep/packing-section';
import { TravelInfoSection } from '@/components/prep/travel-info-section';
import { useCurrentTrip } from '@/lib/hooks/use-current-trip';

type Props = {
  userId: string;
  members: FamilyMember[];
};

export function PrepView({ userId, members }: Props) {
  const tripQ = useCurrentTrip();
  const trip = tripQ.data ?? null;

  if (tripQ.isLoading) {
    return <FullPageNote>여행 정보를 불러오는 중…</FullPageNote>;
  }
  if (!trip) {
    return (
      <FullPageNote>
        아직 여행이 없어요. Supabase 대시보드에서 <code className="rounded bg-mute px-1">trips</code> 에 첫 여행을 추가하세요.
      </FullPageNote>
    );
  }

  return (
    <div className="flex flex-col gap-6 pb-8">
      <header className="px-6 pt-4">
        <h1 className="text-title-lg font-semibold text-text">준비</h1>
        <p className="pt-1 text-body-sm text-text-muted">
          출발 전 준비물과 여행 중 참고 정보를 모아 둡니다.
        </p>
      </header>

      <PackingSection tripId={trip.id} userId={userId} members={members} />
      <TravelInfoSection tripId={trip.id} userId={userId} />
    </div>
  );
}

function FullPageNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4 px-6 py-6">
      <h1 className="text-title-lg font-semibold text-text">준비</h1>
      <p className="rounded-card border border-dashed border-hairline bg-card p-5 text-center text-body-sm text-text-muted">
        {children}
      </p>
    </div>
  );
}
