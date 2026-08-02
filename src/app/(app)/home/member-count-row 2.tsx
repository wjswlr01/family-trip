'use client';

import { useState } from 'react';
import { Minus, Plus, Users } from 'lucide-react';
import { useCurrentTrip, useUpdateTripMemberCount } from '@/lib/hooks/use-current-trip';

const MIN = 1;
const MAX = 30;

export function MemberCountRow() {
  const tripQ = useCurrentTrip();
  const trip = tripQ.data ?? null;
  const updateCount = useUpdateTripMemberCount();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!trip) return null;

  async function step(delta: number) {
    if (!trip) return;
    const next = trip.member_count + delta;
    if (next < MIN || next > MAX) return;
    setErrorMsg(null);
    try {
      await updateCount.mutateAsync({ id: trip.id, memberCount: next });
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '인원 저장에 실패했습니다.');
    }
  }

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center gap-3 rounded-card border border-hairline bg-card p-4">
        <div className="grid h-11 w-11 flex-none place-items-center rounded-card bg-mute text-text">
          <Users className="h-5 w-5" strokeWidth={1.5} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-body-lg font-semibold text-text">여행 인원</div>
          <div className="text-body-sm text-text-muted">앱에 가입한 사람 수와 달라도 괜찮아요</div>
        </div>
        <div className="flex flex-none items-center gap-1">
          <StepButton
            label="인원 한 명 줄이기"
            onClick={() => step(-1)}
            disabled={trip.member_count <= MIN}
          >
            <Minus className="h-4 w-4" strokeWidth={2} />
          </StepButton>
          <span className="w-10 text-center text-title font-semibold tabular text-text">
            {trip.member_count}
          </span>
          <StepButton
            label="인원 한 명 늘리기"
            onClick={() => step(1)}
            disabled={trip.member_count >= MAX}
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
          </StepButton>
        </div>
      </div>
      {errorMsg && (
        <div className="rounded-button bg-danger-subtle px-3 py-2 text-body-sm text-danger-strong">
          {errorMsg}
        </div>
      )}
    </section>
  );
}

function StepButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="grid h-11 w-11 place-items-center rounded-button border border-hairline bg-card text-text disabled:text-text-disabled"
    >
      {children}
    </button>
  );
}
