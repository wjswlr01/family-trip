'use client';

import clsx from 'clsx';
import { LoaderCircle, RefreshCw, Ship, type LucideIcon } from 'lucide-react';
import type { DaySegment } from '@/lib/hooks/use-day-routes';
import { DirectionsLink } from '@/components/routes/directions-link';
import { MODE_ICON } from '@/components/routes/icons';
import { formatDistance, formatDuration, hasFerry, MODE_LABEL } from '@/lib/routes/types';

type Props = {
  segment: DaySegment;
  onToggle: () => void;
  onRetry: () => void;
  toggling?: boolean;
};

/**
 * 타임라인 카드 사이의 이동 구간.
 * 탭하면 수단이 차량 → 대중교통 → 도보 순으로 바뀌고 override 로 저장된다.
 */
export function TransitSegment({ segment, onToggle, onRetry, toggling }: Props) {
  const ferry = segment.mode === 'transit' && hasFerry(segment.transitLines);
  const Icon: LucideIcon = ferry ? Ship : MODE_ICON[segment.mode];
  const label = ferry ? '페리' : MODE_LABEL[segment.mode];
  const busy = toggling || segment.status === 'loading';

  return (
    <div className="flex gap-3">
      <div className="flex w-12 flex-none justify-center">
        <div className="w-px bg-text-disabled" />
      </div>
      <button
        type="button"
        onClick={segment.status === 'error' ? onRetry : onToggle}
        disabled={busy}
        aria-label={
          segment.status === 'error' ? '이동 정보 다시 계산' : `이동수단 바꾸기 (현재 ${label})`
        }
        className={clsx(
          'flex min-h-9 flex-1 items-center gap-1.5 self-start rounded-button px-2 py-1.5 text-left transition-colors',
          'active:bg-mute disabled:active:bg-transparent',
        )}
      >
        {busy ? (
          <>
            <LoaderCircle className="h-4 w-4 flex-none animate-spin text-text-muted" strokeWidth={1.5} />
            <span className="text-caption text-text-muted">이동 정보 계산 중…</span>
          </>
        ) : segment.status === 'error' ? (
          <>
            <RefreshCw className="h-4 w-4 flex-none text-text-muted" strokeWidth={1.5} />
            <span className="text-caption text-text-muted">
              {segment.errorMsg ?? '이동 정보를 불러오지 못했어요'} · 다시 시도
            </span>
          </>
        ) : (
          <>
            <Icon className="h-4 w-4 flex-none text-text-muted" strokeWidth={1.5} />
            <span className="text-caption text-text-muted tabular">
              {label} {formatDuration(segment.durationSec ?? 0)}
              {segment.distanceM !== null && ` · ${formatDistance(segment.distanceM)}`}
            </span>
            {segment.estimated && (
              <span
                className="rounded-badge bg-warning-subtle px-1 py-0.5 text-micro text-warning-strong"
                title="여행일 시간표가 아직 공개되지 않아 같은 요일·시각으로 추정한 값입니다"
              >
                예상
              </span>
            )}
            {segment.isOverride && (
              <span className="rounded-badge bg-mute px-1 py-0.5 text-micro text-text-muted">
                직접 지정
              </span>
            )}
          </>
        )}
      </button>
      {/* 현지 실시간 정보는 구글맵 앱이 정확하다. 수단 토글 버튼과 겹치지 않게 옆에 둔다. */}
      <DirectionsLink
        from={{ lat: segment.fromItem.place.lat, lng: segment.fromItem.place.lng }}
        to={{ lat: segment.toItem.place.lat, lng: segment.toItem.place.lng }}
        mode={segment.mode}
        compact
      />
    </div>
  );
}
