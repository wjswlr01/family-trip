import clsx from 'clsx';
import { type LucideIcon, MessageCircle, Utensils, Coffee, MapPin, Landmark } from 'lucide-react';
import { AvatarStack } from './avatar-stack';

export type PlaceCategory = 'food' | 'cafe' | 'sight' | 'etc';

type Member = { nickname: string; color: string; avatarUrl?: string | null };

type Props = {
  category: PlaceCategory;
  title: string;
  meta?: string; // "명소 · 서큘러키 · 한국어 가이드 투어"
  members?: Member[]; // 코멘트 참여자
  commentCount?: number;
  timeSlot?: string; // "09:00" — 타임라인 사용 시
  onClick?: () => void;
  compact?: boolean;
  children?: React.ReactNode; // 카테고리 배지 아래 액션 버튼 등
};

const CATEGORY_ICON: Record<PlaceCategory, LucideIcon> = {
  food: Utensils,
  cafe: Coffee,
  sight: Landmark,
  etc: MapPin,
};

/**
 * 플레이스 카드 — 시안 §"플레이스 카드":
 *  - padding 13/14, radius-card(12), border 1px hairline
 *  - 아이콘 타일 56×56, radius-card, bg-hairline
 *  - 제목 16·600 최대 2줄 말줄임, 메타 14·400
 *  - 아바타 스택 22 (sm) — 코멘트 참여자
 *  - 전체 카드가 탭 영역 (최소 높이 76)
 *  - 누름 상태: 배경 divider
 */
export function PlaceCard({
  category,
  title,
  meta,
  members,
  commentCount,
  timeSlot,
  onClick,
  compact = false,
  children,
}: Props) {
  const Icon = CATEGORY_ICON[category];
  const clickable = !!onClick;
  const Root = clickable ? 'button' : 'div';

  return (
    <Root
      {...(clickable
        ? { type: 'button' as const, onClick }
        : {})}
      className={clsx(
        'flex w-full flex-col gap-2.5 rounded-card border border-hairline bg-card p-3.5 text-left transition-colors',
        clickable && 'active:bg-mute',
      )}
    >
      <div className="flex gap-3">
        {timeSlot ? (
          <div className="flex w-14 flex-none flex-col items-center gap-1 pt-1">
            <span className="text-label font-semibold text-text">{timeSlot}</span>
          </div>
        ) : (
          <div className="grid h-14 w-14 flex-none place-items-center rounded-card bg-hairline text-text">
            <Icon className="h-5 w-5" strokeWidth={1.5} />
          </div>
        )}

        <div className="min-w-0 flex-1 flex-col gap-1">
          <div className="text-body-lg font-semibold leading-snug text-text line-clamp-2">
            {title}
          </div>
          {meta && (
            <div className="mt-1 text-body-sm text-text-muted line-clamp-2">{meta}</div>
          )}
          {(members?.length || commentCount) && !compact && (
            <div className="mt-2 flex items-center gap-2">
              {members && members.length > 0 && <AvatarStack members={members} size="sm" max={3} />}
              {typeof commentCount === 'number' && commentCount > 0 && (
                <span className="ml-1 inline-flex items-center gap-1 text-micro text-text-muted">
                  <MessageCircle className="h-3 w-3" strokeWidth={1.5} />
                  댓글 {commentCount}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {children}
    </Root>
  );
}
