'use client';

import { useState } from 'react';
import clsx from 'clsx';
import { ChevronDown, Minus, Plus } from 'lucide-react';
import { tripDays, useCurrentTrip } from '@/lib/hooks/use-current-trip';
import { useSetTripDayMembers, useTripDayMembers } from '@/lib/hooks/use-trip-day-members';

const MIN = 1;
const MAX = 30;

/**
 * 일자별 인원 — 기본 인원과 다른 날만 고친다.
 * 예산의 1인당 금액은 그 날 함께한 인원으로 나눈다.
 */
export function DayMembersSection() {
  const tripQ = useCurrentTrip();
  const trip = tripQ.data ?? null;
  const membersQ = useTripDayMembers(trip?.id);
  const setMembers = useSetTripDayMembers();
  const [expanded, setExpanded] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!trip) return null;

  const days = tripDays(trip);
  const overrides = membersQ.data ?? new Map<number, number>();
  const countOf = (day: number) => overrides.get(day) ?? trip.member_count;

  async function save(day: number, next: number | null) {
    if (!trip) return;
    setErrorMsg(null);
    try {
      await setMembers.mutateAsync({ tripId: trip.id, dayNo: day, memberCount: next });
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '일자별 인원 저장에 실패했습니다.');
    }
  }

  function step(day: number, delta: number) {
    const next = countOf(day) + delta;
    if (next < MIN || next > MAX) return;
    // 기본 인원과 같아지면 예외를 지운다 — 행이 있으면 곧 "이 날은 다르다" 는 뜻이다.
    void save(day, next === trip!.member_count ? null : next);
  }

  return (
    <section className="flex flex-col gap-2">
      <div className="overflow-hidden rounded-card border border-hairline bg-card">
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
          className="flex w-full items-center gap-3 p-4 text-left"
        >
          <div className="min-w-0 flex-1">
            <div className="text-body-lg font-semibold text-text">일자별 인원</div>
            <div className="text-body-sm text-text-muted">
              {overrides.size > 0
                ? `${overrides.size}일은 기본 인원과 달라요`
                : '중간에 합류·귀국하는 사람이 있으면 그 날만 고치세요'}
            </div>
          </div>
          <ChevronDown
            className={clsx(
              'h-4 w-4 flex-none text-text-muted transition-transform',
              expanded && 'rotate-180',
            )}
            strokeWidth={1.5}
          />
        </button>

        {expanded && (
          <ul className="border-t border-hairline">
            {days.map((d) => {
              const count = countOf(d.day);
              const custom = overrides.has(d.day);
              return (
                <li
                  key={d.day}
                  className="flex items-center gap-2 border-b border-hairline px-4 py-2 last:border-b-0"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-body-sm font-semibold text-text">Day {d.day}</div>
                    <div className="text-caption text-text-muted">{d.label}</div>
                  </div>
                  {custom && (
                    <button
                      type="button"
                      onClick={() => void save(d.day, null)}
                      className="flex-none rounded-button px-2 py-1 text-caption text-accent"
                    >
                      기본값으로
                    </button>
                  )}
                  <div className="flex flex-none items-center gap-1">
                    <StepButton
                      label={`Day ${d.day} 인원 한 명 줄이기`}
                      onClick={() => step(d.day, -1)}
                      disabled={count <= MIN}
                    >
                      <Minus className="h-4 w-4" strokeWidth={2} />
                    </StepButton>
                    <span
                      className={clsx(
                        'w-8 text-center text-body font-semibold tabular',
                        custom ? 'text-accent' : 'text-text',
                      )}
                    >
                      {count}
                    </span>
                    <StepButton
                      label={`Day ${d.day} 인원 한 명 늘리기`}
                      onClick={() => step(d.day, 1)}
                      disabled={count >= MAX}
                    >
                      <Plus className="h-4 w-4" strokeWidth={2} />
                    </StepButton>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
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
      className="grid h-9 w-9 place-items-center rounded-button border border-hairline bg-card text-text disabled:text-text-disabled"
    >
      {children}
    </button>
  );
}
