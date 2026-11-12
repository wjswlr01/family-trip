'use client';

import { useState } from 'react';
import Image from 'next/image';
import clsx from 'clsx';
import type { PlaceCategory } from '@/lib/hooks/use-places';
import { photoUrl, staticMapUrl } from '@/lib/places/media';
import { CATEGORY_ICON } from './category';

type Props = {
  photoRef: string | null; // "places/{id}/photos/{name}"
  alt: string;
  category: PlaceCategory;
  className?: string;
  widthHint?: number; // 서버 프록시가 리사이즈해서 반환할 최대 너비. 기본 400.
  sizes?: string;
  priority?: boolean;
  /** 사진이 없을 때 대신 보여줄 정적 지도의 좌표. 없으면 바로 카테고리 아이콘. */
  coords?: { lat: number; lng: number };
  /** 정적 지도로 대신 보여줄 때 왼쪽 아래에 얹는 안내 문구. */
  mapCaption?: string;
  iconClassName?: string;
};

/**
 * 장소 사진 — 사진이 나오는 곳(썸네일·캐러셀·지도 액션 시트)은 전부 이걸 쓴다.
 *
 * 서버 프록시(`/api/places/photo`) 를 통해 Places 사진을 표시하고, 실패하면 카테고리
 * 아이콘으로 바꾼다. 실패한 <img> 를 그대로 두면 깨진 이미지 자리에 alt(장소명) 가
 * 박스 안에 찍힌다. 프록시가 만료된 photo name 을 스스로 갈아 끼우지만
 * (photo-refresh.ts), 구글에서 사진이 아예 사라진 경우까지 막을 수는 없다.
 *
 * photoRef 가 없으면 coords 가 있을 때 정적 지도, 그마저 실패하면 아이콘.
 */
export function PlacePhoto({
  photoRef,
  alt,
  category,
  className,
  widthHint = 400,
  sizes = '128px',
  priority,
  coords,
  mapCaption,
  iconClassName = 'h-6 w-6',
}: Props) {
  // 실패한 src 를 기억한다 — 장소 데이터가 새 photo_ref 로 갱신되면 다시 시도하도록.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const Icon = CATEGORY_ICON[category];

  const isMap = !photoRef && !!coords;
  const src = photoRef
    ? photoUrl(photoRef, widthHint)
    : coords
      ? staticMapUrl(coords.lat, coords.lng)
      : null;

  if (!src || src === failedSrc) {
    return (
      <div className={clsx('grid place-items-center bg-hairline text-text-muted', className)}>
        <Icon className={iconClassName} strokeWidth={1.5} />
      </div>
    );
  }

  return (
    <div className={clsx('relative overflow-hidden bg-hairline', className)}>
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        priority={priority}
        // onError 가 돌기 전 한 프레임에도 alt 가 비치지 않게.
        className="object-cover text-transparent"
        unoptimized
        onError={() => setFailedSrc(src)}
      />
      {isMap && mapCaption && (
        <span className="absolute bottom-2 left-2 rounded-badge bg-card/90 px-2 py-1 text-caption text-text-muted">
          {mapCaption}
        </span>
      )}
    </div>
  );
}
