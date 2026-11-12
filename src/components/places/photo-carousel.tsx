'use client';

import { useState } from 'react';
import clsx from 'clsx';
import type { PlaceCategory } from '@/lib/hooks/use-places';
import { PlacePhoto } from './place-photo';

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
 * 사진 한 장이 깨지면 그 칸만 카테고리 아이콘이 된다 (PlacePhoto).
 */
export function PhotoCarousel({ photoRefs, alt, category, coords }: Props) {
  const [index, setIndex] = useState(0);

  if (photoRefs.length === 0) {
    return (
      <PlacePhoto
        photoRef={null}
        alt={`${alt} 위치 지도`}
        category={category}
        coords={coords}
        mapCaption="등록된 사진이 없어 지도로 대신 보여드려요"
        className="aspect-4/3 w-full"
        sizes="480px"
        iconClassName="h-10 w-10"
      />
    );
  }

  return (
    <div className="relative">
      <div
        className="no-scrollbar flex aspect-4/3 w-full snap-x snap-mandatory overflow-x-auto"
        onScroll={(e) => {
          const el = e.currentTarget;
          const next = Math.round(el.scrollLeft / el.clientWidth);
          if (next !== index) setIndex(next);
        }}
      >
        {photoRefs.map((ref, i) => (
          <PlacePhoto
            key={ref}
            photoRef={ref}
            alt={photoRefs.length > 1 ? `${alt} 사진 ${i + 1}` : alt}
            category={category}
            className="h-full w-full flex-none snap-center"
            widthHint={800}
            sizes="480px"
            priority={i === 0}
            iconClassName="h-10 w-10"
          />
        ))}
      </div>

      {photoRefs.length > 1 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
          {photoRefs.map((ref, i) => (
            <span
              key={ref}
              className={clsx(
                'h-1.5 rounded-pill transition-all',
                i === index ? 'w-4 bg-card' : 'w-1.5 bg-card/60',
              )}
            />
          ))}
        </div>
      )}
    </div>
  );
}
