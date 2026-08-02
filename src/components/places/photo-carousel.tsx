'use client';

import { useState } from 'react';
import Image from 'next/image';
import clsx from 'clsx';
import type { PlaceCategory } from '@/lib/hooks/use-places';
import { photoUrl, staticMapUrl } from '@/lib/places/media';
import { CATEGORY_ICON } from './category';

type Props = {
  photoRefs: string[];
  alt: string;
  category: PlaceCategory;
  /** 사진이 없을 때 대신 보여줄 지도의 좌표. */
  coords?: { lat: number; lng: number };
};

/**
 * 가로 스와이프 사진 캐러셀.
 * 구글에 사진이 없는 장소(자연보호구역 등)는 정적 지도로 대신하고,
 * 그마저 실패하면(키에 Maps Static API 미허용) 카테고리 아이콘으로 되돌아간다.
 */
export function PhotoCarousel({ photoRefs, alt, category, coords }: Props) {
  const [index, setIndex] = useState(0);
  const [mapFailed, setMapFailed] = useState(false);
  const Icon = CATEGORY_ICON[category];

  if (photoRefs.length === 0) {
    if (coords && !mapFailed) {
      return (
        <div className="relative aspect-[4/3] w-full bg-hairline">
          <Image
            src={staticMapUrl(coords.lat, coords.lng)}
            alt={`${alt} 위치 지도`}
            fill
            sizes="480px"
            className="object-cover"
            unoptimized
            onError={() => setMapFailed(true)}
          />
          <span className="absolute bottom-2 left-2 rounded-badge bg-card/90 px-2 py-1 text-caption text-text-muted">
            등록된 사진이 없어 지도로 대신 보여드려요
          </span>
        </div>
      );
    }
    return (
      <div className="grid aspect-[4/3] w-full place-items-center bg-hairline text-text-muted">
        <Icon className="h-10 w-10" strokeWidth={1.5} />
      </div>
    );
  }

  return (
    <div className="relative">
      <div
        className="no-scrollbar flex aspect-[4/3] w-full snap-x snap-mandatory overflow-x-auto"
        onScroll={(e) => {
          const el = e.currentTarget;
          const next = Math.round(el.scrollLeft / el.clientWidth);
          if (next !== index) setIndex(next);
        }}
      >
        {photoRefs.map((ref, i) => (
          <div key={ref} className="relative h-full w-full flex-none snap-center bg-hairline">
            <Image
              src={photoUrl(ref, 800)}
              alt={photoRefs.length > 1 ? `${alt} 사진 ${i + 1}` : alt}
              fill
              sizes="480px"
              priority={i === 0}
              className="object-cover"
              unoptimized
            />
          </div>
        ))}
      </div>

      {photoRefs.length > 1 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
          {photoRefs.map((ref, i) => (
            <span
              key={ref}
              className={clsx(
                'h-1.5 rounded-pill transition-all',
                i === index ? 'w-4 bg-white' : 'w-1.5 bg-white/60',
              )}
            />
          ))}
        </div>
      )}
    </div>
  );
}
