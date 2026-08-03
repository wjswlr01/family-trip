'use client';

import { useState } from 'react';
import Image from 'next/image';
import { ChevronRight, Navigation, Star } from 'lucide-react';
import { BottomSheet } from '@/components/ui';
import { CATEGORY_ICON, CATEGORY_LABEL } from '@/components/places/category';
import { photoUrl, staticMapUrl } from '@/lib/places/media';
import type { ItineraryItem } from '@/lib/hooks/use-itinerary';
import { destinationUrl, MODE_LABEL, type TravelMode } from '@/lib/routes/types';

type Props = {
  open: boolean;
  onClose: () => void;
  item: ItineraryItem | null;
  /** 몇 번째 장소인지 (0-based). 배지 숫자와 맞춘다. */
  index: number;
  /** 이 장소로/에서 이어지는 구간의 이동수단. 딥링크의 travelmode 로 넘긴다. */
  mode: TravelMode | null;
  onDetail: () => void;
};

/** 지도·리스트에서 장소를 탭했을 때의 액션 시트 — 상세로 갈지, 길을 찾을지만 묻는다. */
export function PlaceActionSheet({ open, onClose, item, index, mode, onDetail }: Props) {
  if (!item) return null;
  const place = item.place;

  return (
    <BottomSheet open={open} onClose={onClose} title={place.name}>
      <div className="mt-4 flex flex-col gap-4 pb-1">
        <div className="flex gap-3">
          <PlaceThumb place={place} />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body-sm text-text-muted">
              <span className="rounded-badge bg-mute px-1.5 py-0.5 text-caption">
                {index + 1}번째 · {CATEGORY_LABEL[place.category]}
              </span>
              <span className="tabular">{item.time.slice(0, 5)}</span>
            </div>
            {place.rating !== null && (
              <span className="flex items-center gap-1 text-body-sm tabular text-text-muted">
                <Star className="h-4 w-4 text-warning" strokeWidth={1.5} />
                <span className="font-semibold text-text">{place.rating}</span>
                {place.user_rating_count !== null &&
                  `(${place.user_rating_count.toLocaleString('ko-KR')})`}
              </span>
            )}
            {place.address && <p className="text-body-sm text-text">{place.address}</p>}
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onDetail}
            className="flex h-13 flex-1 items-center justify-center gap-1 rounded-button bg-accent-subtle text-body font-semibold text-accent"
          >
            상세 보기
            <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
          </button>
          {/* 현지 실시간 정보는 구글맵 앱이 정확하다. 새 창으로 넘긴다. */}
          <a
            href={destinationUrl({ lat: place.lat, lng: place.lng }, mode ?? undefined)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-13 flex-1 items-center justify-center gap-1.5 rounded-button bg-accent text-body font-semibold text-white"
          >
            <Navigation className="h-4 w-4" strokeWidth={1.5} />
            길찾기
            {mode && <span className="text-caption font-normal">({MODE_LABEL[mode]})</span>}
          </a>
        </div>
      </div>
    </BottomSheet>
  );
}

/** 대표 사진 썸네일. 사진이 없으면 정적 지도, 그마저 실패하면 카테고리 아이콘. */
function PlaceThumb({ place }: { place: ItineraryItem['place'] }) {
  const [failed, setFailed] = useState(false);
  const Icon = CATEGORY_ICON[place.category];
  const src = place.photo_ref ? photoUrl(place.photo_ref, 200) : staticMapUrl(place.lat, place.lng);

  if (failed) {
    return (
      <div className="grid h-20 w-20 flex-none place-items-center rounded-card bg-hairline text-text-muted">
        <Icon className="h-6 w-6" strokeWidth={1.5} />
      </div>
    );
  }

  return (
    <div className="relative h-20 w-20 flex-none overflow-hidden rounded-card bg-hairline">
      <Image
        src={src}
        alt={place.name}
        fill
        sizes="80px"
        className="object-cover"
        unoptimized
        onError={() => setFailed(true)}
      />
    </div>
  );
}
