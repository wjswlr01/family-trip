'use client';

import { useState } from 'react';
import Image from 'next/image';
import clsx from 'clsx';
import type { PlaceCategory } from '@/lib/hooks/use-places';
import { CATEGORY_ICON } from './category';

type Props = {
  photoRefs: string[];
  alt: string;
  category: PlaceCategory;
};

/** 가로 스와이프 사진 캐러셀. 사진이 없으면 카테고리 아이콘 placeholder. */
export function PhotoCarousel({ photoRefs, alt, category }: Props) {
  const [index, setIndex] = useState(0);
  const Icon = CATEGORY_ICON[category];

  if (photoRefs.length === 0) {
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
              src={`/api/places/photo?name=${encodeURIComponent(ref)}&w=800`}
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
