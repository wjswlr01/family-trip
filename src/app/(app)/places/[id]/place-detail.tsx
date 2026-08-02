'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import {
  BookOpen,
  CalendarPlus,
  ChevronLeft,
  Clock,
  Globe,
  MapPin,
  Navigation,
  Phone,
  Star,
} from 'lucide-react';
import { CommentSection } from '@/components/comments/comment-section';
import { AmenityChips } from '@/components/places/amenity-chips';
import { CATEGORY_ICON, CATEGORY_LABEL } from '@/components/places/category';
import { GoogleReviews } from '@/components/places/google-reviews';
import { PhotoCarousel } from '@/components/places/photo-carousel';
import { WishlistSection } from '@/components/places/wishlist-section';
import { AddToItinerarySheet } from '@/components/places/add-to-itinerary-sheet';
import { useCurrentTrip } from '@/lib/hooks/use-current-trip';
import { useAddItineraryItem, useItinerary } from '@/lib/hooks/use-itinerary';
import { usePlace, useSyncPlaceDetails, useUpdatePlace } from '@/lib/hooks/use-places';
import { todayHours, todayWeekdayIndex } from '@/lib/places/hours';
import type { OpeningHours } from '@/lib/places/api';
import { destinationUrl } from '@/lib/routes/types';

const PRICE_LABEL: Record<string, string> = {
  PRICE_LEVEL_FREE: '무료',
  PRICE_LEVEL_INEXPENSIVE: '$',
  PRICE_LEVEL_MODERATE: '$$',
  PRICE_LEVEL_EXPENSIVE: '$$$',
  PRICE_LEVEL_VERY_EXPENSIVE: '$$$$',
};

export function PlaceDetail({ placeId, userId }: { placeId: string; userId: string }) {
  const router = useRouter();
  const tripQ = useCurrentTrip();
  const placeQ = usePlace(placeId);
  const place = placeQ.data;

  // 상세 전용 필드(사진 10장·리뷰·편의정보)를 여기서 딱 한 번 채운다.
  const extrasQ = useSyncPlaceDetails(place);

  const itineraryQ = useItinerary(place?.trip_id);
  const addItineraryItem = useAddItineraryItem();
  const updatePlace = useUpdatePlace();

  const [memo, setMemo] = useState('');
  const [memoLoadedFor, setMemoLoadedFor] = useState<string | null>(null);
  const [scheduling, setScheduling] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // 장소를 받아온 시점에 메모 초안을 한 번 채운다 (setState-during-render 패턴).
  if (place && memoLoadedFor !== place.id) {
    setMemoLoadedFor(place.id);
    setMemo(place.memo ?? '');
  }

  if (placeQ.isLoading) {
    return <Note>장소를 불러오는 중…</Note>;
  }
  if (!place) {
    return <Note>장소를 찾을 수 없어요. 저장 목록에서 지워졌을 수 있어요.</Note>;
  }

  const scheduled = (itineraryQ.data ?? []).find((it) => it.place_id === place.id) ?? null;

  // 동기화 직후에는 DB 왕복보다 방금 받아온 응답이 빠르므로 둘을 합쳐 쓴다.
  const extras = extrasQ.data;
  const photoRefs =
    place.photo_refs?.length
      ? place.photo_refs
      : (extras?.photoNames ?? (place.photo_ref ? [place.photo_ref] : []));
  // current 쪽이 공휴일 같은 예외를 반영한다.
  const hours =
    place.current_opening_hours ??
    extras?.currentOpeningHours ??
    place.opening_hours ??
    extras?.openingHours ??
    null;
  const ratingCount = place.user_rating_count ?? extras?.userRatingCount ?? null;
  const summary = place.editorial_summary ?? extras?.editorialSummary ?? null;
  const phone = place.phone ?? extras?.phone ?? null;
  const website = place.website_uri ?? extras?.websiteUri ?? null;
  const priceLabel = PRICE_LABEL[place.price_level ?? extras?.priceLevel ?? ''] ?? null;
  const memoDirty = memo.trim() !== (place.memo ?? '');
  const Icon = CATEGORY_ICON[place.category];
  const eatery = place.category === 'food' || place.category === 'cafe';

  async function onSaveMemo() {
    if (!place) return;
    setErrorMsg(null);
    try {
      await updatePlace.mutateAsync({
        id: place.id,
        tripId: place.trip_id,
        patch: { memo: memo.trim() || null },
      });
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '메모 저장 실패');
    }
  }

  async function onSchedule(input: { day_no: number; time: string }) {
    if (!place) return;
    setErrorMsg(null);
    try {
      await addItineraryItem.mutateAsync({
        trip_id: place.trip_id,
        place_id: place.id,
        day_no: input.day_no,
        time: input.time,
        created_by: userId,
      });
      setScheduling(false);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '일정 배치 실패');
    }
  }

  return (
    <div className="flex flex-col">
      <header className="sticky top-0 z-20 flex items-center gap-1 border-b border-hairline bg-card px-2 py-2">
        <button
          type="button"
          onClick={() => router.back()}
          aria-label="뒤로"
          className="grid h-11 w-11 flex-none place-items-center rounded-button text-text"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={1.5} />
        </button>
        <h1 className="min-w-0 flex-1 truncate pr-3 text-body-lg font-semibold text-text">
          {place.name}
        </h1>
      </header>

      <PhotoCarousel
        photoRefs={photoRefs}
        alt={place.name}
        category={place.category}
        coords={{ lat: place.lat, lng: place.lng }}
      />

      <section className="flex flex-col gap-2 px-6 pt-4">
        <h2 className="text-title font-semibold text-text">{place.name}</h2>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body-sm text-text-muted">
          <span className="inline-flex items-center gap-1 rounded-badge bg-hairline px-1.5 py-0.5 text-caption text-text">
            <Icon className="h-3.5 w-3.5" strokeWidth={1.5} />
            {CATEGORY_LABEL[place.category]}
          </span>
          {place.rating !== null && (
            <span className="inline-flex items-center gap-1 tabular">
              <Star className="h-3.5 w-3.5 text-warning" strokeWidth={1.5} />
              <span className="font-semibold text-text">{place.rating.toFixed(1)}</span>
              {ratingCount !== null && <span>({ratingCount.toLocaleString('ko-KR')})</span>}
            </span>
          )}
          {priceLabel && <span className="font-semibold text-text">{priceLabel}</span>}
        </div>
        {summary && <p className="text-body-sm text-text-muted">{summary}</p>}
        {place.address && (
          <p className="flex gap-1.5 text-body-sm text-text-muted">
            <MapPin className="mt-0.5 h-4 w-4 flex-none" strokeWidth={1.5} />
            {place.address}
          </p>
        )}
        {(phone || website) && (
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {phone && (
              <a
                href={`tel:${phone.replace(/\s/g, '')}`}
                className="inline-flex items-center gap-1.5 py-1 text-body-sm text-accent"
              >
                <Phone className="h-4 w-4" strokeWidth={1.5} />
                {phone}
              </a>
            )}
            {website && (
              <a
                href={website}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-w-0 items-center gap-1.5 py-1 text-body-sm text-accent"
              >
                <Globe className="h-4 w-4 flex-none" strokeWidth={1.5} />
                <span className="truncate">홈페이지</span>
              </a>
            )}
          </div>
        )}
      </section>

      <AmenityChips amenities={place.amenities ?? extras?.amenities ?? null} />

      {hours && <OpeningHoursBlock hours={hours} />}

      <section className="flex flex-col gap-2 px-6 pt-5">
        <label htmlFor="place-memo" className="text-label font-semibold text-text-muted">
          메모
        </label>
        <textarea
          id="place-memo"
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          rows={3}
          maxLength={500}
          placeholder="가족이 같이 볼 메모를 남겨보세요"
          className="w-full resize-none rounded-card border border-hairline bg-card p-3.5 text-body outline-none placeholder:text-text-muted focus:border-accent"
        />
        {memoDirty && (
          <button
            type="button"
            onClick={onSaveMemo}
            disabled={updatePlace.isPending}
            className="h-11 rounded-button bg-accent text-body font-semibold text-white disabled:bg-accent-disabled"
          >
            {updatePlace.isPending ? '저장 중…' : '메모 저장'}
          </button>
        )}
      </section>

      <section className="flex gap-2 px-6 pt-5">
        <a
          href={destinationUrl({ lat: place.lat, lng: place.lng })}
          target="_blank"
          rel="noreferrer"
          className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-button border border-hairline bg-card text-body font-semibold text-text"
        >
          <Navigation className="h-4 w-4" strokeWidth={1.5} />
          구글맵 길찾기
        </a>
        <button
          type="button"
          onClick={() => (scheduled ? router.push('/itinerary') : setScheduling(true))}
          className={clsx(
            'flex h-12 flex-1 items-center justify-center gap-1.5 rounded-button text-body font-semibold',
            scheduled ? 'bg-accent-subtle text-accent' : 'bg-accent text-white',
          )}
        >
          <CalendarPlus className="h-4 w-4" strokeWidth={1.5} />
          {scheduled ? '일정에서 보기' : '일정에 추가'}
        </button>
      </section>

      {/* 구글이 메뉴를 API 로 주지 않아서, 메뉴는 구글맵 앱으로 넘겨서 본다. */}
      {eatery && (
        <section className="px-6 pt-2">
          <a
            href={`https://www.google.com/maps/place/?q=place_id:${place.google_place_id}`}
            target="_blank"
            rel="noreferrer"
            className="flex h-12 items-center justify-center gap-1.5 rounded-button border border-hairline bg-card text-body font-semibold text-text"
          >
            <BookOpen className="h-4 w-4" strokeWidth={1.5} />
            구글맵에서 메뉴 보기
          </a>
        </section>
      )}

      {scheduled && (
        <p className="px-6 pt-2 text-body-sm text-text-muted">
          Day {scheduled.day_no} · {scheduled.time.slice(0, 5)} 에 배정돼 있어요.
        </p>
      )}

      {eatery && <WishlistSection placeId={place.id} userId={userId} />}

      {errorMsg && (
        <p className="mx-6 mt-4 rounded-button bg-danger-subtle px-3 py-2 text-body-sm text-danger-strong">
          {errorMsg}
        </p>
      )}

      <GoogleReviews reviews={place.reviews ?? extras?.reviews ?? null} />

      <div className="mt-6 border-t border-hairline pt-5">
        <CommentSection placeId={place.id} tripId={place.trip_id} userId={userId} />
      </div>

      <AddToItinerarySheet
        open={scheduling}
        onClose={() => setScheduling(false)}
        trip={tripQ.data ?? null}
        placeName={place.name}
        saving={addItineraryItem.isPending}
        onConfirm={onSchedule}
      />
    </div>
  );
}

/** weekdayDescriptions 는 월요일부터. 오늘 요일만 굵게. */
function OpeningHoursBlock({ hours }: { hours: OpeningHours }) {
  const today = todayWeekdayIndex();
  const now = todayHours(hours);
  return (
    <section className="flex flex-col gap-2 px-6 pt-5">
      <h3 className="flex items-center gap-1.5 text-label font-semibold text-text-muted">
        <Clock className="h-4 w-4" strokeWidth={1.5} />
        영업시간
        {now && (
          <span
            className={clsx(
              'rounded-badge px-1.5 py-0.5 text-caption font-semibold',
              now.closed ? 'bg-danger-subtle text-danger-strong' : 'bg-accent-subtle text-accent',
            )}
          >
            {now.closed ? '오늘 휴무' : `오늘 ${now.text}`}
          </span>
        )}
      </h3>
      <ul className="flex flex-col gap-1 rounded-card border border-hairline bg-card p-3.5">
        {hours.weekdayDescriptions.map((line, i) => (
          <li
            key={line}
            className={clsx(
              'text-body-sm',
              i === today ? 'font-semibold text-text' : 'text-text-muted',
            )}
          >
            {line}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <div className="px-6 py-6">
      <p className="rounded-card border border-dashed border-hairline bg-card p-5 text-center text-body-sm text-text-muted">
        {children}
      </p>
    </div>
  );
}
