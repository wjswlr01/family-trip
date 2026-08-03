'use client';

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ConfirmSheet, DayChip, useConfirmSheet } from '@/components/ui';
import { TimelineRow } from '@/components/itinerary/timeline-row';
import { TransitSegment } from '@/components/itinerary/transit-segment';
import { ItineraryItemSheet } from '@/components/itinerary/item-sheet';
import { tripDays, useCurrentTrip } from '@/lib/hooks/use-current-trip';
import { useCommentSummary } from '@/lib/hooks/use-comments';
import { useDayNotes } from '@/lib/hooks/use-day-notes';
import {
  useDayRoutes,
  useToggleSegmentMode,
  type DaySegment,
} from '@/lib/hooks/use-day-routes';
import {
  useDeleteItineraryItem,
  useItinerary,
  useUpdateItineraryItem,
  type ItineraryItem,
} from '@/lib/hooks/use-itinerary';

export function ItineraryTab() {
  const router = useRouter();
  const tripQ = useCurrentTrip();
  const trip = tripQ.data ?? null;
  const itineraryQ = useItinerary(trip?.id);
  const dayNotesQ = useDayNotes(trip?.id);
  const commentsQ = useCommentSummary(trip?.id);
  const updateItem = useUpdateItineraryItem();
  const deleteItem = useDeleteItineraryItem();
  const { ask, confirmProps } = useConfirmSheet();

  const days = trip ? tripDays(trip) : [];
  const [dayNo, setDayNo] = useState(0);

  const { segments, retry: retryRoutes, cacheError } = useDayRoutes(trip, dayNo);
  const toggleMode = useToggleSegmentMode();

  // Day 가 10개라 390px 화면을 넘긴다 — 선택된 칩을 항상 보이도록 스크롤.
  const chipRefs = useRef(new Map<number, HTMLButtonElement>());
  useEffect(() => {
    chipRefs.current
      .get(dayNo)
      ?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [dayNo, days.length]);

  const [editing, setEditing] = useState<ItineraryItem | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const items = useMemo(() => {
    const all = itineraryQ.data ?? [];
    return all.filter((it) => it.day_no === dayNo);
  }, [itineraryQ.data, dayNo]);

  async function onSubmitEdit(input: { day_no: number; time: string; note: string }) {
    if (!editing || !trip) return;
    setErrorMsg(null);
    try {
      await updateItem.mutateAsync({
        id: editing.id,
        trip_id: trip.id,
        patch: { ...input, note: input.note.trim() || null },
      });
      setEditing(null);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '일정 수정 실패');
    }
  }

  async function onToggleMode(seg: DaySegment) {
    if (!trip) return;
    setErrorMsg(null);
    try {
      await toggleMode.mutateAsync({
        trip_id: trip.id,
        day_no: dayNo,
        from_item_id: seg.fromItem.id,
        to_item_id: seg.toItem.id,
        mode: seg.mode,
      });
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '이동수단 변경 실패');
    }
  }

  async function onConfirmDelete() {
    if (!editing || !trip) return;
    const ok = await ask({
      title: '일정에서 뺄까요?',
      description: editing.place.name,
      confirmLabel: '일정에서 빼기',
    });
    if (!ok) return;
    setErrorMsg(null);
    try {
      await deleteItem.mutateAsync({ id: editing.id, trip_id: trip.id });
      setEditing(null);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '일정 삭제 실패');
    }
  }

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

  const dayMeta = days.find((d) => d.day === dayNo);
  const dayNote = dayNotesQ.data?.get(dayNo);

  return (
    <div className="flex flex-col">
      <div className="sticky top-0 z-10 border-b border-hairline bg-card px-6 pb-3 pt-3">
        <h1 className="pb-3 text-title-lg font-semibold text-text">일정</h1>
        <div className="no-scrollbar -mx-6 flex snap-x gap-2 overflow-x-auto scroll-px-6 px-6">
          {days.map((d) => (
            <DayChip
              key={d.day}
              ref={(el) => {
                if (el) chipRefs.current.set(d.day, el);
                else chipRefs.current.delete(d.day);
              }}
              day={d.day}
              dateLabel={d.label}
              active={dayNo === d.day}
              onClick={() => setDayNo(d.day)}
            />
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-1 px-6 pb-3 pt-3.5">
        <span className="text-body-sm text-text-muted">
          {dayMeta ? `${dayMeta.date.getMonth() + 1}월 ${dayMeta.date.getDate()}일 · ` : ''}
          장소 {items.length}곳
        </span>
        {dayNote && <p className="text-body font-semibold text-text">{dayNote}</p>}
      </div>

      <div className="flex flex-col gap-2 px-6 pb-6">
        {itineraryQ.isLoading ? (
          <div className="rounded-card border border-dashed border-hairline bg-card p-6 text-center text-body-sm text-text-muted">
            불러오는 중…
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-card border border-dashed border-hairline bg-card p-6 text-center text-body-sm text-text-muted">
            이 날에 배치된 장소가 없어요.
            <br />
            <span className="text-text">저장 탭에서 &ldquo;일정에 넣기&rdquo;</span> 로 추가하세요.
          </div>
        ) : (
          items.map((it, i) => (
            <Fragment key={it.id}>
              <TimelineRow
                time={it.time}
                category={it.place.category}
                title={it.place.name}
                meta={it.place.address ?? undefined}
                note={it.note}
                members={commentsQ.data?.get(it.place_id)?.members}
                commentCount={commentsQ.data?.get(it.place_id)?.count}
                isLast={i === items.length - 1}
                onClick={() => router.push(`/places/${it.place_id}`)}
                onEdit={() => setEditing(it)}
              />
              {segments[i] && (
                <TransitSegment
                  segment={segments[i]}
                  onToggle={() => onToggleMode(segments[i])}
                  onRetry={retryRoutes}
                  toggling={
                    toggleMode.isPending &&
                    toggleMode.variables?.from_item_id === segments[i].fromItem.id
                  }
                />
              )}
            </Fragment>
          ))
        )}
      </div>

      {cacheError && (
        <div className="mx-6 mb-4 rounded-button bg-warning-subtle px-3 py-2 text-body-sm text-warning-strong">
          이동 정보를 계산할 수 없어요 — route_segments 조회 실패 ({cacheError})
        </div>
      )}

      {errorMsg && (
        <div className="mx-6 mb-4 rounded-button bg-danger-subtle px-3 py-2 text-body-sm text-danger-strong">
          {errorMsg}
        </div>
      )}

      <ItineraryItemSheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        trip={trip}
        placeName={editing?.place.name ?? null}
        initial={{
          day_no: editing?.day_no ?? 0,
          time: (editing?.time ?? '10:00:00').slice(0, 5),
          note: editing?.note ?? '',
        }}
        saving={updateItem.isPending || deleteItem.isPending}
        onSubmit={onSubmitEdit}
        onDelete={onConfirmDelete}
      />

      {/* 일정 편집 시트를 열어 둔 채 확인을 받으므로 그 위에 겹친다. */}
      <ConfirmSheet {...confirmProps} stacked />
    </div>
  );
}

function FullPageNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4 px-6 py-6">
      <h1 className="text-title-lg font-semibold text-text">일정</h1>
      <p className="rounded-card border border-dashed border-hairline bg-card p-5 text-center text-body-sm text-text-muted">
        {children}
      </p>
    </div>
  );
}
