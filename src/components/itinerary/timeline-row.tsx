'use client';

import { Clock3, MessageCircle } from 'lucide-react';
import { AvatarStack } from '@/components/ui';
import { CATEGORY_ICON } from '@/components/places/category';
import type { PlaceCategory } from '@/lib/hooks/use-places';

type Props = {
  time: string; // "HH:mm" (또는 "HH:mm:ss")
  category: PlaceCategory;
  title: string;
  meta?: string;
  /** 그날 그 장소 메모 (itinerary_items.note). */
  note?: string | null;
  members?: { nickname: string; color: string; avatarUrl?: string | null }[];
  commentCount?: number;
  isLast?: boolean;
  /** 장소 상세로 이동. */
  onClick?: () => void;
  /** 시간·날짜 편집 시트 열기. 카드 탭이 상세로 가므로 별도 버튼이 필요하다. */
  onEdit?: () => void;
};

/**
 * 시안 02 일정의 timeline row.
 * 좌측: 시간 + 컬러 도트 + 세로 라인.
 * 우측: 카테고리 아이콘 타일 + 제목 + 메타 + 시간 편집 버튼.
 */
export function TimelineRow({
  time,
  category,
  title,
  meta,
  note,
  members,
  commentCount,
  isLast,
  onClick,
  onEdit,
}: Props) {
  const Icon = CATEGORY_ICON[category];
  const hhmm = time.slice(0, 5);
  return (
    <div className="flex gap-3">
      <div className="flex w-12 flex-none flex-col items-center">
        <span className="text-label font-semibold text-text">{hhmm}</span>
        <div className="mt-1.5 h-2.5 w-2.5 rounded-full bg-accent" />
        {!isLast && <div className="mt-0.5 w-px flex-1 bg-text-disabled" />}
      </div>
      <div className="flex flex-1 items-start gap-1 rounded-card border border-hairline bg-card px-3 py-2.5">
        <button
          type="button"
          onClick={onClick}
          className="flex min-w-0 flex-1 gap-3 rounded-card text-left transition-colors active:bg-mute"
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
            {note && (
              <div className="mt-1 text-body-sm text-text line-clamp-2">{note}</div>
            )}
            {(members?.length || commentCount) && (
              <div className="mt-1.5 flex items-center gap-2">
                {members && members.length > 0 && (
                  <AvatarStack members={members} size="sm" max={3} />
                )}
                {!!commentCount && (
                  <span className="inline-flex items-center gap-1 text-micro text-text-muted">
                    <MessageCircle className="h-3 w-3" strokeWidth={1.5} />
                    댓글 {commentCount}
                  </span>
                )}
              </div>
            )}
          </div>
        </button>
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            aria-label="시간 · 날짜 변경"
            className="grid h-11 w-11 flex-none place-items-center rounded-button text-text-muted"
          >
            <Clock3 className="h-4 w-4" strokeWidth={1.5} />
          </button>
        )}
      </div>
    </div>
  );
}
