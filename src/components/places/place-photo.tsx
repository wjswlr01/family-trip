'use client';

import Image from 'next/image';
import { Landmark } from 'lucide-react';
import clsx from 'clsx';

type Props = {
  photoRef: string | null; // "places/{id}/photos/{name}"
  alt: string;
  className?: string;
  widthHint?: number; // 서버 프록시가 리사이즈해서 반환할 최대 너비. 기본 400.
  sizes?: string;
};

/**
 * 서버 프록시(`/api/places/photo`) 를 통해 Places 사진을 표시.
 * photoRef 가 없으면 카테고리 아이콘 fallback.
 */
export function PlacePhoto({ photoRef, alt, className, widthHint = 400, sizes = '128px' }: Props) {
  if (!photoRef) {
    return (
      <div
        className={clsx(
          'grid place-items-center bg-hairline text-text-muted',
          className,
        )}
      >
        <Landmark className="h-6 w-6" strokeWidth={1.5} />
      </div>
    );
  }
  const src = `/api/places/photo?name=${encodeURIComponent(photoRef)}&w=${widthHint}`;
  return (
    <div className={clsx('relative overflow-hidden bg-hairline', className)}>
      <Image src={src} alt={alt} fill sizes={sizes} className="object-cover" unoptimized />
    </div>
  );
}
