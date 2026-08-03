'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import { Trash2 } from 'lucide-react';
import { ConfirmSheet, PlaceCard, useConfirmSheet } from '@/components/ui';
import { PlacesSearchInput } from '@/components/places/search-input';
import { SavePlaceSheet } from '@/components/places/save-place-sheet';
import { AddToItinerarySheet } from '@/components/places/add-to-itinerary-sheet';
import { useCurrentTrip } from '@/lib/hooks/use-current-trip';
import {
  usePlaces,
  useSavePlace,
  useDeletePlace,
  type PlaceCategory,
  type SavedPlace,
} from '@/lib/hooks/use-places';
import { useAddItineraryItem, useItinerary } from '@/lib/hooks/use-itinerary';
import { useCommentSummary } from '@/lib/hooks/use-comments';
import { guessCategory, type PlaceDetails } from '@/lib/places/api';

type CategoryFilter = 'all' | PlaceCategory;

const CATEGORY_LABEL: Record<CategoryFilter, string> = {
  all: '전체',
  food: '맛집',
  cafe: '카페',
  sight: '명소',
  etc: '기타',
};

export function SavedTab({ userId }: { userId: string }) {
  const router = useRouter();
  const tripQ = useCurrentTrip();
  const trip = tripQ.data ?? null;

  const placesQ = usePlaces(trip?.id);
  const itineraryQ = useItinerary(trip?.id);
  const commentsQ = useCommentSummary(trip?.id);
  const savePlace = useSavePlace();
  const deletePlace = useDeletePlace();
  const addItineraryItem = useAddItineraryItem();
  const { ask, confirmProps } = useConfirmSheet();

  const [filter, setFilter] = useState<CategoryFilter>('all');

  // 저장 시트 (검색 후)
  const [pickedDetails, setPickedDetails] = useState<PlaceDetails | null>(null);
  // 일정 시트 (기존 장소)
  const [scheduling, setScheduling] = useState<SavedPlace | null>(null);
  // 에러 메시지
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const scheduledPlaceIds = useMemo(() => {
    const set = new Map<string, { day_no: number; time: string }>();
    for (const it of itineraryQ.data ?? []) {
      if (!set.has(it.place_id)) set.set(it.place_id, { day_no: it.day_no, time: it.time });
    }
    return set;
  }, [itineraryQ.data]);

  const filtered = useMemo(() => {
    const all = placesQ.data ?? [];
    if (filter === 'all') return all;
    return all.filter((p) => p.category === filter);
  }, [placesQ.data, filter]);

  const counts = useMemo(() => {
    const c: Record<CategoryFilter, number> = { all: 0, food: 0, cafe: 0, sight: 0, etc: 0 };
    for (const p of placesQ.data ?? []) {
      c.all += 1;
      c[p.category] += 1;
    }
    return c;
  }, [placesQ.data]);

  async function onSaveConfirm(input: { category: PlaceCategory }) {
    if (!trip || !pickedDetails) return;
    setErrorMsg(null);
    try {
      await savePlace.mutateAsync({
        trip_id: trip.id,
        google_place_id: pickedDetails.id,
        name: pickedDetails.displayName,
        lat: pickedDetails.lat,
        lng: pickedDetails.lng,
        address: pickedDetails.formattedAddress || null,
        rating: pickedDetails.rating,
        user_rating_count: pickedDetails.userRatingCount,
        photo_ref: pickedDetails.photoName,
        photo_refs: pickedDetails.photoNames,
        opening_hours: pickedDetails.openingHours,
        category: input.category,
        created_by: userId,
      });
      setPickedDetails(null);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '저장 실패');
    }
  }

  async function onDeletePlace(p: SavedPlace) {
    if (!trip) return;
    const ok = await ask({
      title: '저장 목록에서 뺄까요?',
      description: p.name,
      confirmLabel: '목록에서 빼기',
    });
    if (!ok) return;
    deletePlace.mutate({ id: p.id, tripId: trip.id });
  }

  async function onSchedule(input: { day_no: number; time: string }) {
    if (!trip || !scheduling) return;
    setErrorMsg(null);
    try {
      await addItineraryItem.mutateAsync({
        trip_id: trip.id,
        place_id: scheduling.id,
        day_no: input.day_no,
        time: input.time,
        created_by: userId,
      });
      setScheduling(null);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '일정 배치 실패');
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

  return (
    <div className="flex flex-col">
      <div className="sticky top-0 z-10 border-b border-hairline bg-card px-6 pb-3 pt-3">
        <h1 className="pb-3 text-title-lg font-semibold text-text">저장한 장소</h1>
        <PlacesSearchInput
          onPick={(details) => {
            setErrorMsg(null);
            setPickedDetails(details);
          }}
        />
      </div>

      <div className="flex gap-2 overflow-x-auto px-6 py-3">
        {(Object.keys(CATEGORY_LABEL) as CategoryFilter[]).map((k) => {
          const active = filter === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              className={clsx(
                'flex h-9 flex-none items-center gap-1 rounded-full px-3.5 text-label',
                active
                  ? 'bg-text text-white font-semibold'
                  : 'border border-hairline bg-card text-text',
              )}
              aria-pressed={active}
            >
              {CATEGORY_LABEL[k]}
              <span className={active ? 'text-white/85 font-normal' : 'text-text-muted'}>
                {counts[k]}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-2 px-6 pb-6">
        {placesQ.isLoading ? (
          <FullPageNote>불러오는 중…</FullPageNote>
        ) : filtered.length === 0 ? (
          <div className="rounded-card border border-dashed border-hairline bg-card p-6 text-center text-body-sm text-text-muted">
            {filter === 'all'
              ? '저장한 장소가 없어요. 위에서 검색해서 저장해 보세요.'
              : `${CATEGORY_LABEL[filter]} 카테고리에 저장된 장소가 없어요.`}
          </div>
        ) : (
          filtered.map((p) => {
            const scheduled = scheduledPlaceIds.get(p.id);
            const comments = commentsQ.data?.get(p.id);
            return (
              <PlaceCard
                key={p.id}
                category={p.category}
                title={p.name}
                meta={p.address ?? ''}
                members={comments?.members}
                commentCount={comments?.count}
                onClick={() => router.push(`/places/${p.id}`)}
              >
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setScheduling(p)}
                    className={clsx(
                      'h-11 flex-1 rounded-button text-body-sm font-semibold',
                      scheduled
                        ? 'border border-hairline bg-card text-text-muted'
                        : 'bg-accent-subtle text-accent',
                    )}
                  >
                    {scheduled
                      ? `Day ${scheduled.day_no} ${scheduled.time.slice(0, 5)} 배정됨`
                      : '일정에 넣기'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePlace(p)}
                    aria-label="저장에서 빼기"
                    className="grid h-11 w-11 flex-none place-items-center rounded-button border border-hairline text-text-muted"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </div>
              </PlaceCard>
            );
          })
        )}
      </div>

      {errorMsg && (
        <div className="mx-6 mb-4 rounded-button bg-danger-subtle px-3 py-2 text-body-sm text-danger-strong">
          {errorMsg}
        </div>
      )}

      <SavePlaceSheet
        open={pickedDetails !== null}
        onClose={() => setPickedDetails(null)}
        details={pickedDetails}
        initialCategory={pickedDetails ? guessCategory(pickedDetails) : 'etc'}
        saving={savePlace.isPending}
        onConfirm={onSaveConfirm}
      />

      <AddToItinerarySheet
        open={scheduling !== null}
        onClose={() => setScheduling(null)}
        trip={trip}
        placeName={scheduling?.name ?? null}
        saving={addItineraryItem.isPending}
        onConfirm={onSchedule}
      />

      <ConfirmSheet {...confirmProps} />
    </div>
  );
}

function FullPageNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4 px-6 py-6">
      <h1 className="text-title-lg font-semibold text-text">저장</h1>
      <p className="rounded-card border border-dashed border-hairline bg-card p-5 text-center text-body-sm text-text-muted">
        {children}
      </p>
    </div>
  );
}
