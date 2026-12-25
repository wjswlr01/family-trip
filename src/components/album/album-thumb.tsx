'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import clsx from 'clsx';
import { ImageOff, Loader2 } from 'lucide-react';
import { albumThumbUrl } from '@/lib/hooks/use-album';

/**
 * 업로드 직후엔 드라이브가 썸네일을 아직 안 만들었다. 이 간격으로 몇 번 더 받아 본다.
 * 동영상은 몇 분 걸리기도 해서 뒤쪽 간격을 길게 둔다.
 */
const RETRY_DELAYS_MS = [2_000, 4_000, 8_000, 15_000, 30_000, 60_000, 120_000];

type Props = {
  photoId: string;
  size: 'grid' | 'view';
  alt: string;
  className?: string;
  /** 뷰어처럼 비율을 지키며 들어가야 하면 contain. 그리드는 정사각 cover. */
  fit?: 'cover' | 'contain';
  /** 어두운 뷰어 위에서는 안내 글자를 밝게. */
  dark?: boolean;
};

/**
 * 앨범 썸네일 (/api/album/thumb). 드라이브가 만든 JPEG 라 HEIC 원본도 어느 브라우저에서나 보인다.
 * 받지 못하면 "처리 중" 을 띄우고 간격을 늘려 가며 다시 받는다. 끝내 안 되면 아이콘.
 * 실패한 <img> 는 감춰 둔다 — 그대로 두면 깨진 이미지 자리에 파일명(alt) 이 찍힌다.
 */
export function AlbumThumb({ photoId, size, alt, className, fit = 'cover', dark = false }: Props) {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const gaveUp = failed && attempt >= RETRY_DELAYS_MS.length;

  useEffect(() => {
    if (!failed || gaveUp) return;
    const t = setTimeout(() => {
      setFailed(false);
      setAttempt((a) => a + 1);
    }, RETRY_DELAYS_MS[attempt]);
    return () => clearTimeout(t);
  }, [failed, gaveUp, attempt]);

  const tone = dark ? 'text-white/70' : 'text-text-muted';

  return (
    <div className={clsx('relative overflow-hidden', !dark && 'bg-hairline', className)}>
      {!failed && (
        <Image
          key={attempt}
          src={albumThumbUrl(photoId, size, attempt)}
          alt={alt}
          fill
          sizes={size === 'grid' ? '33vw' : '100vw'}
          loading={size === 'grid' ? 'lazy' : 'eager'}
          draggable={false}
          unoptimized
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={clsx(
            'select-none text-transparent',
            fit === 'cover' ? 'object-cover' : 'object-contain',
          )}
        />
      )}
      {failed && !gaveUp && (
        <div className={clsx('absolute inset-0 grid place-items-center', tone)}>
          <span className="flex flex-col items-center gap-1 text-caption">
            <Loader2 className="h-5 w-5 animate-spin" strokeWidth={1.5} />
            처리 중
          </span>
        </div>
      )}
      {gaveUp && (
        <div className={clsx('absolute inset-0 grid place-items-center', tone)}>
          <ImageOff className="h-6 w-6" strokeWidth={1.5} aria-label={`${alt} — 불러오지 못했어요`} />
        </div>
      )}
      {!failed && !loaded && size === 'view' && (
        <div className={clsx('pointer-events-none absolute inset-0 grid place-items-center', tone)}>
          <Loader2 className="h-6 w-6 animate-spin" strokeWidth={1.5} />
        </div>
      )}
    </div>
  );
}
