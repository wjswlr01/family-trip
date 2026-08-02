import clsx from 'clsx';
import { MessageCircle } from 'lucide-react';
import { CATEGORY_ICON } from '@/components/places/category';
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
  // children 에 액션 버튼이 들어오므로 카드 전체를 button 으로 감싸면 버튼이 중첩된다.
  // 대신 아이콘·제목 영역만 탭 타깃으로 만든다.
  const Head = clickable ? 'button' : 'div';

  return (
    <div className="flex w-full flex-col gap-2.5 rounded-card border border-hairline bg-card p-3.5 text-left">
      <Head
        {...(clickable ? { type: 'button' as const, onClick } : {})}
        className={clsx(
          'flex w-full gap-3 rounded-card text-left transition-colors',
          clickable && 'active:bg-mute',
        )}
      >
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
      </Head>

      {children}
    </div>
  );
}
