'use client';

import { ExternalLink } from 'lucide-react';
import { directionsUrl, type TravelMode } from '@/lib/routes/types';

type Props = {
  from: { lat: number; lng: number };
  to: { lat: number; lng: number };
  mode: TravelMode;
  /** 타임라인처럼 자리가 좁은 곳에서는 아이콘만 보여준다. */
  compact?: boolean;
};

const LABEL = '구글맵에서 실시간 경로 보기';

/** 실시간 운행정보는 구글맵 앱에 맡긴다 (lib/routes/types.ts directionsUrl 주석). */
export function DirectionsLink({ from, to, mode, compact }: Props) {
  const href = directionsUrl(from, to, mode);

  if (compact) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        aria-label={LABEL}
        title={LABEL}
        className="flex min-h-9 w-9 flex-none items-center justify-center rounded-button text-text-muted transition-colors active:bg-mute"
      >
        <ExternalLink className="h-4 w-4" strokeWidth={1.5} />
      </a>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="flex min-h-11 items-center justify-center gap-1.5 rounded-button border border-hairline px-3 text-body-sm text-text transition-colors active:bg-mute"
    >
      <ExternalLink className="h-4 w-4 flex-none text-text-muted" strokeWidth={1.5} />
      {LABEL}
    </a>
  );
}
