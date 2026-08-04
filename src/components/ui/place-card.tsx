import clsx from 'clsx';
import { MessageCircle } from 'lucide-react';
import { CATEGORY_ICON, CATEGORY_LABEL } from '@/components/places/category';
import { catColorCss } from '@/lib/map/style';
import { PlacePhoto } from '@/components/places/place-photo';
import { AvatarStack } from './avatar-stack';

export type PlaceCategory = 'food' | 'cafe' | 'sight' | 'etc';

type Member = { nickname: string; color: string; avatarUrl?: string | null };

type Props = {
  category: PlaceCategory;
  title: string;
  /** 주소. 카테고리 라벨은 이 문자열 앞에 자동으로 붙는다. */
  address?: string | null;
  /** Google Places 사진 참조 ("places/{id}/photos/{name}"). 없으면 카테고리 아이콘 fallback. */
  photoRef?: string | null;
  members?: Member[]; // 코멘트 참여자
  commentCount?: number;
  timeSlot?: string; // "09:00" — 타임라인 사용 시
  onClick?: () => void;
  compact?: boolean;
  children?: React.ReactNode; // 카테고리 배지 아래 액션 버튼 등
};

/**
 * 플레이스 카드 — 저장 · 스케줄 리스트에서 함께 쓴다.
 *
 * 좌측 타일: 대표 이미지 썸네일 (photoRef). 없으면 카테고리 아이콘 fallback.
 * 메타 행: `카테고리(볼드·색상) · 주소` — 스케줄 시트의 PlaceRow 와 동일 규칙.
 *
 * timeSlot 이 있으면 왼쪽 타일 자리에 시각 라벨을 대신 넣는다 (타임라인 뷰용).
 */
export function PlaceCard({
  category,
  title,
  address,
  photoRef,
  members,
  commentCount,
  timeSlot,
  onClick,
  compact = false,
  children,
}: Props) {
  const clickable = !!onClick;
  // children 에 액션 버튼이 들어오므로 카드 전체를 button 으로 감싸면 버튼이 중첩된다.
  // 대신 아이콘·제목 영역만 탭 타깃으로 만든다.
  const Head = clickable ? 'button' : 'div';
  const Icon = CATEGORY_ICON[category];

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
        ) : photoRef ? (
          <PlacePhoto
            photoRef={photoRef}
            alt={title}
            className="h-14 w-14 flex-none rounded-card"
            widthHint={128}
            sizes="56px"
          />
        ) : (
          <div className="grid h-14 w-14 flex-none place-items-center rounded-card bg-hairline text-text">
            <Icon className="h-5 w-5" strokeWidth={1.5} />
          </div>
        )}

        <div className="min-w-0 flex-1 flex-col gap-1">
          <div className="text-body-lg font-semibold leading-snug text-text line-clamp-2">
            {title}
          </div>
          <div className="mt-1 text-body-sm text-text-muted line-clamp-2">
            {/* 카테고리는 지도 필터 칩·스케줄 시트의 PlaceRow 와 같은 굵기·색으로. */}
            <span className="font-semibold" style={{ color: catColorCss(category) }}>
              {CATEGORY_LABEL[category]}
            </span>
            {address ? ` · ${address}` : ''}
          </div>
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
