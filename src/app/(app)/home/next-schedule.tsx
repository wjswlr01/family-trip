'use client';

import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { CATEGORY_ICON } from '@/components/places/category';
import { useItinerary, type ItineraryItem } from '@/lib/hooks/use-itinerary';
import { tripDays, useCurrentTrip, type Trip } from '@/lib/hooks/use-current-trip';

const PREVIEW_COUNT = 3;

/**
 * 다음 일정 미리보기 — 아직 지나지 않은 첫 일정이 속한 Day 를 앞에서 세 개만 보여 준다.
 *
 * 일정 시각은 "현지 벽시계" 라 한국에서 볼 때와 시드니에서 볼 때 기준이 조금 어긋난다.
 * 미리보기라 그 정도 오차는 감수한다 (정확한 순서는 일정 탭에서 본다).
 */
export function NextSchedule() {
  const tripQ = useCurrentTrip();
  const trip = tripQ.data ?? null;
  const itineraryQ = useItinerary(trip?.id);

  if (!trip) return null;

  const items = itineraryQ.data ?? [];
  const upcoming = pickUpcoming(trip, items);

  return (
    <section className="flex flex-col gap-2 px-6">
      <div className="flex items-center gap-2">
        <h2 className="flex-1 text-h3 font-semibold text-text">
          {upcoming ? upcoming.dayLabel : '다음 일정'}
        </h2>
        <Link href="/itinerary" className="text-body-sm font-semibold text-accent">
          전체 보기
        </Link>
      </div>

      {!upcoming ? (
        <p className="rounded-card border border-dashed border-hairline bg-card p-5 text-center text-body-sm text-text-muted">
          {itineraryQ.isLoading
            ? '불러오는 중…'
            : items.length === 0
              ? '저장 탭에서 장소를 담고 일정에 넣어 보세요.'
              : '남은 일정이 없어요.'}
        </p>
      ) : (
        <ul className="flex flex-col overflow-hidden rounded-card border border-hairline bg-card">
          {upcoming.items.map((it) => {
            const Icon = CATEGORY_ICON[it.place.category];
            return (
              <li key={it.id} className="border-b border-hairline last:border-b-0">
                <Link
                  href={`/places/${it.place_id}`}
                  className="flex items-center gap-3 px-4 py-3"
                >
                  <span className="w-11 flex-none text-label font-semibold tabular text-text">
                    {it.time.slice(0, 5)}
                  </span>
                  <div className="grid h-9 w-9 flex-none place-items-center rounded-card bg-mute text-text">
                    <Icon className="h-4.5 w-4.5" strokeWidth={1.5} />
                  </div>
                  <span className="min-w-0 flex-1 truncate text-body font-semibold text-text">
                    {it.place.name}
                  </span>
                  <ChevronRight className="h-4 w-4 flex-none text-text-muted" strokeWidth={1.5} />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

type Upcoming = { dayLabel: string; items: ItineraryItem[] };

function pickUpcoming(trip: Trip, items: ItineraryItem[]): Upcoming | null {
  if (items.length === 0) return null;
  const days = tripDays(trip);
  const now = Date.now();

  const at = (it: ItineraryItem): number => {
    const day = days[it.day_no];
    if (!day) return Number.POSITIVE_INFINITY;
    const [h, m] = it.time.split(':').map(Number);
    const d = new Date(day.date);
    d.setHours(h ?? 0, m ?? 0, 0, 0);
    return d.getTime();
  };

  // items 는 day_no → time 순으로 이미 정렬되어 온다.
  const next = items.find((it) => at(it) >= now);
  if (!next) return null;

  const sameDay = items.filter((it) => it.day_no === next.day_no);
  const from = sameDay.indexOf(next);
  const day = days[next.day_no];
  return {
    dayLabel: day ? `Day ${next.day_no} · ${day.label}` : `Day ${next.day_no}`,
    items: sameDay.slice(from, from + PREVIEW_COUNT),
  };
}
