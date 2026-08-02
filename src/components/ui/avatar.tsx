import Image from 'next/image';
import clsx from 'clsx';

export type AvatarSize = 'sm' | 'md' | 'lg' | 'xl';

const SIZE_PX: Record<AvatarSize, number> = {
  sm: 22, // 카드 내부
  md: 28, // 스택 기본
  lg: 34, // 홈 멤버
  xl: 112, // 마이페이지
};

const TEXT_PX: Record<AvatarSize, number> = {
  sm: 10,
  md: 11,
  lg: 13,
  xl: 36,
};

type Props = {
  nickname: string;
  color: string; // personal color hex
  size?: AvatarSize;
  avatarUrl?: string | null;
  ringed?: boolean; // 마이페이지 큰 아바타는 개인색 링
  className?: string;
};

/**
 * 프로필 아바타. 이미지가 있으면 이미지, 없으면 개인색 배경 + 닉네임 첫 글자.
 * 크기 3단계 + 마이페이지 xl. 시안 §"아바타 스택" 스펙 기반.
 */
export function Avatar({
  nickname,
  color,
  size = 'md',
  avatarUrl,
  ringed = false,
  className,
}: Props) {
  const px = SIZE_PX[size];
  const textPx = TEXT_PX[size];
  const initial = nickname.trim().slice(0, 1) || '?';

  const ringStyle: React.CSSProperties = ringed
    ? { boxShadow: `inset 0 0 0 2px var(--color-card), 0 0 0 4px ${color}` }
    : {};

  if (avatarUrl) {
    return (
      <div
        className={clsx('relative overflow-hidden rounded-full', className)}
        style={{ width: px, height: px, ...ringStyle }}
      >
        <Image
          src={avatarUrl}
          alt={nickname}
          fill
          sizes={`${px}px`}
          className="object-cover"
          unoptimized
        />
      </div>
    );
  }

  return (
    <div
      className={clsx(
        'grid place-items-center rounded-full font-semibold text-white',
        className,
      )}
      style={{
        width: px,
        height: px,
        backgroundColor: color,
        fontSize: textPx,
        ...ringStyle,
      }}
      aria-label={nickname}
    >
      {initial}
    </div>
  );
}
