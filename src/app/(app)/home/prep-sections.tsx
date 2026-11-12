'use client';

import type { FamilyMember } from './family-row';
import { PackingSection } from '@/components/prep/packing-section';
import { TravelInfoSection } from '@/components/prep/travel-info-section';
import { useCurrentTrip } from '@/lib/hooks/use-current-trip';

/**
 * 준비물 체크리스트 · 여행 정보(항공·숙소, 현지 정보, 비상 연락처, 메모).
 * 예전 준비 탭 자리를 앨범 탭이 가져가서 홈 맨 아래로 옮겼다. 기능은 그대로다.
 */
export function PrepSections({ userId, members }: { userId: string; members: FamilyMember[] }) {
  const tripQ = useCurrentTrip();
  const trip = tripQ.data ?? null;
  if (!trip) return null;

  return (
    <div className="flex flex-col gap-6 border-t border-hairline pt-6">
      <PackingSection tripId={trip.id} userId={userId} members={members} />
      <TravelInfoSection tripId={trip.id} userId={userId} />
    </div>
  );
}
