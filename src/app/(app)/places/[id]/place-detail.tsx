'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import {
  CalendarPlus,
  ChevronDown,
  ChevronLeft,
  Clock,
  Coins,
  ExternalLink,
  Globe,
  MapPin,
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
import { usePlace, useSyncPlaceDetails } from '@/lib/hooks/use-places';
import { todayHours, todayWeekdayIndex } from '@/lib/places/hours';
import type { OpeningHours } from '@/lib/places/api';
import { placeInfoUrl } from '@/lib/routes/types';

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

  const [scheduling, setScheduling] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
  const Icon = CATEGORY_ICON[place.category];
  const eatery = place.category === 'food' || place.category === 'cafe';
  const today = hours ? todayHours(hours) : null;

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
    <div className="flex flex-col pb-[calc(var(--spacing-tabbar)+24px)]">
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

      {/*
        기본 정보 — 여기서 판단이 끝나야 한다. 평점·가격대·전화·오늘 영업시간처럼
        "갈까 말까" 를 정하는 값은 접지 않고, 요일별 전체·리뷰·편의정보만 접어 둔다.
      */}
      <section className="flex flex-col gap-2 px-6 pt-4">
        <h2 className="text-title font-semibold text-text">{place.name}</h2>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="inline-flex w-fit items-center gap-1 rounded-badge bg-hairline px-1.5 py-0.5 text-caption text-text">
            <Icon className="h-3.5 w-3.5" strokeWidth={1.5} />
            {CATEGORY_LABEL[place.category]}
          </span>
          {place.rating !== null && (
            <span className="inline-flex items-center gap-1 text-body-sm">
              <Star className="h-4 w-4 text-accent" strokeWidth={1.5} />
              <span className="font-semibold tabular text-text">{place.rating.toFixed(1)}</span>
              {ratingCount !== null && (
                <span className="tabular text-text-muted">
                  ({ratingCount.toLocaleString('ko-KR')})
                </span>
              )}
            </span>
          )}
          {priceLabel && (
            <span className="inline-flex items-center gap-1 text-body-sm">
              <Coins className="h-4 w-4 text-text-muted" strokeWidth={1.5} />
              <span className="font-semibold text-text">{priceLabel}</span>
            </span>
          )}
        </div>
        {summary && <p className="text-body-sm text-text-muted">{summary}</p>}
        {place.address && (
          <p className="flex gap-1.5 text-body-sm text-text-muted">
            <MapPin className="mt-0.5 h-4 w-4 flex-none" strokeWidth={1.5} />
            {place.address}
          </p>
        )}
        {today && (
          <p className="flex items-center gap-1.5 text-body-sm text-text-muted">
            <Clock className="h-4 w-4 flex-none" strokeWidth={1.5} />
            <span
              className={clsx(
                'rounded-badge px-1.5 py-0.5 text-caption font-semibold',
                today.closed
                  ? 'bg-danger-subtle text-danger-strong'
                  : 'bg-accent-subtle text-accent',
              )}
            >
              {today.closed ? '오늘 휴무' : `오늘 ${today.text}`}
            </span>
          </p>
        )}
        {phone && (
          <a
            href={`tel:${phone.replace(/\s/g, '')}`}
            className="inline-flex w-fit items-center gap-1.5 py-1 text-body-sm text-accent"
          >
            <Phone className="h-4 w-4 flex-none" strokeWidth={1.5} />
            {phone}
          </a>
        )}
        {website && (
          <a
            href={website}
            target="_blank"
            rel="noreferrer"
            className="inline-flex w-fit min-w-0 items-center gap-1.5 py-1 text-body-sm text-accent"
          >
            <Globe className="h-4 w-4 flex-none" strokeWidth={1.5} />
            <span className="truncate">홈페이지</span>
          </a>
        )}
        {/*
          장소 정보 화면으로 보낸다 (길찾기가 아니다). 메뉴도 이 링크로 본다 —
          구글이 메뉴를 API 로 주지 않아 결국 같은 화면이다.
        */}
        <a
          href={placeInfoUrl(place.name, place.google_place_id)}
          target="_blank"
          rel="noreferrer"
          className="mt-1 flex h-12 items-center justify-center gap-1.5 rounded-button border border-hairline bg-card text-body font-semibold text-text"
        >
          <ExternalLink className="h-4 w-4" strokeWidth={1.5} />
          구글맵으로 이동
        </a>

        <button
          type="button"
          onClick={() => setDetailsOpen((v) => !v)}
          aria-expanded={detailsOpen}
          aria-controls="place-details"
          className="flex h-12 w-full items-center justify-center gap-1.5 rounded-button text-body font-semibold text-accent"
        >
          {detailsOpen ? '접기' : '자세히 보기'}
          <ChevronDown
            className={clsx('h-4 w-4 transition-transform duration-200', detailsOpen && 'rotate-180')}
            strokeWidth={1.5}
          />
        </button>
      </section>

      {/* 접혀 있을 때도 DOM 에 남겨야 높이 애니메이션이 되므로, inert 로 초점·낭독에서 뺀다. */}
      <div id="place-details" className="collapsible" data-open={detailsOpen} inert={!detailsOpen}>
        <div>
          {hours && <OpeningHoursBlock hours={hours} />}

          <AmenityChips amenities={place.amenities ?? extras?.amenities ?? null} />

          <GoogleReviews reviews={place.reviews ?? extras?.reviews ?? null} />
        </div>
      </div>

      {/* 가족 코멘트 — 이 앱의 핵심이라 구글이 주는 정보보다 앞에 둔다. */}
      <div className="mt-6 border-t border-hairline pt-5">
        <CommentSection placeId={place.id} tripId={place.trip_id} userId={userId} />
      </div>

      {/*
        일정에 넣는 것이 이 화면의 결론이다. "자세히 보기" 안에 있으면 접힌 채로는
        보이지 않아 못 찾는다. 가족 의견을 읽은 바로 다음에 두고 항상 노출한다.
      */}
      <section className="px-6 pt-5">
        <button
          type="button"
          onClick={() => (scheduled ? router.push('/itinerary') : setScheduling(true))}
          className={clsx(
            'flex h-12 w-full items-center justify-center gap-1.5 rounded-button text-body font-semibold',
            scheduled ? 'bg-accent-subtle text-accent' : 'bg-accent text-white',
          )}
        >
          <CalendarPlus className="h-4 w-4" strokeWidth={1.5} />
          {scheduled ? '일정에서 보기' : '일정에 추가'}
        </button>
        {scheduled && (
          <p className="pt-2 text-body-sm text-text-muted">
            Day {scheduled.day_no} · {scheduled.time.slice(0, 5)} 에 배정돼 있어요.
          </p>
        )}
      </section>

      {eatery && <WishlistSection placeId={place.id} userId={userId} />}

      {errorMsg && (
        <p className="mx-6 mt-4 rounded-button bg-danger-subtle px-3 py-2 text-body-sm text-danger-strong">
          {errorMsg}
        </p>
      )}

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

/** weekdayDescriptions 는 월요일부터. 오늘 요일만 굵게 — 오늘 한 줄은 위 기본 정보에 이미 있다. */
function OpeningHoursBlock({ hours }: { hours: OpeningHours }) {
  const today = todayWeekdayIndex();
  return (
    <section className="flex flex-col gap-2 px-6 pt-5">
      <h3 className="flex items-center gap-1.5 text-label font-semibold text-text-muted">
        <Clock className="h-4 w-4" strokeWidth={1.5} />
        요일별 영업시간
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
