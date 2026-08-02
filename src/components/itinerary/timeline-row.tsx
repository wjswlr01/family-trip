'use client';

import clsx from 'clsx';
import { type LucideIcon, Utensils, Coffee, Landmark, MapPin } from 'lucide-react';
import type { PlaceCategory } from '@/lib/hooks/use-places';

const CATEGORY_ICON: Record<PlaceCategory, LucideIcon> = {
  food: Utensils,
  cafe: Coffee,
  sight: Landmark,
  etc: MapPin,
};

type Props = {
  time: string; // "HH:mm" (또는 "HH:mm:ss")
  category: PlaceCategory;
  title: string;
  meta?: string;
  isLast?: boolean;
  onClick?: () => void;
};

/**
 * 시안 02 일정의 timeline row.
 * 좌측: 시간 + 컬러 도트 + 세로 라인.
 * 우측: 카테고리 아이콘 타일 + 제목 + 메타.
 */
export function TimelineRow({ time, category, title, meta, isLast, onClick }: Props) {
  const Icon = CATEGORY_ICON[category];
  const hhmm = time.slice(0, 5);
  return (
    <div className="flex gap-3">
      <div className="flex w-12 flex-none flex-col items-center">
        <span className="text-label font-semibold text-text">{hhmm}</span>
        <div className="mt-1.5 h-2.5 w-2.5 rounded-full bg-accent" />
        {!isLast && <div className="mt-0.5 w-px flex-1 bg-text-disabled" />}
      </div>
      <button
        type="button"
        onClick={onClick}
        className={clsx(
          'flex flex-1 gap-3 rounded-card border border-hairline bg-card px-3 py-2.5 text-left transition-colors active:bg-mute',
          isLast && 'mb-0',
        )}
      >
        <div className="grid h-14 w-14 flex-none place-items-center rounded-card bg-hairline text-text">
          <Icon className="h-5 w-5" strokeWidth={1.5} />
        </div>
        <div className="min-w-0 flex-1 flex-col gap-1">
          <div className="text-body-lg font-semibold leading-snug text-text line-clamp-2">
            {title}
          </div>
          {meta && (
            <div className="mt-1 text-body-sm text-text-muted line-clamp-1">{meta}</div>
          )}
        </div>
      </button>
    </div>
  );
}
