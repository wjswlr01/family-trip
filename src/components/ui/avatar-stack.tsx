import clsx from 'clsx';
import { Avatar, type AvatarSize } from './avatar';

type Member = { nickname: string; color: string; avatarUrl?: string | null };

type Props = {
  members: Member[];
  size?: AvatarSize;
  max?: number; // 기본 3개 노출 후 "+N"
  className?: string;
};

/**
 * 겹치는 아바타 스택. 시안 §"아바타 스택":
 *  - 22 / 28 / 34 세 사이즈
 *  - 겹침 = -(size * 0.28), 테두리 2px 배경색
 *  - max 초과 시 "+N" 중립 surface 칩
 */
export function AvatarStack({ members, size = 'md', max = 3, className }: Props) {
  const shown = members.slice(0, max);
  const overflow = members.length - shown.length;

  return (
    <div
      className={clsx('flex items-center', className)}
      role="group"
      aria-label={`${members.length}명`}
    >
      {shown.map((m, i) => (
        <div
          key={i}
          className="rounded-full border-2 border-card"
          style={{ marginLeft: i === 0 ? 0 : sizeToOverlap(size) }}
        >
          <Avatar
            nickname={m.nickname}
            color={m.color}
            avatarUrl={m.avatarUrl}
            size={size}
          />
        </div>
      ))}
      {overflow > 0 && (
        <div
          className="grid place-items-center rounded-full border-2 border-card bg-hairline font-semibold text-text-muted"
          style={{
            width: SIZE_PX[size],
            height: SIZE_PX[size],
            fontSize: TEXT_PX[size],
            marginLeft: sizeToOverlap(size),
          }}
        >
          +{overflow}
        </div>
      )}
    </div>
  );
}

const SIZE_PX: Record<AvatarSize, number> = { sm: 22, md: 28, lg: 34, xl: 112 };
const TEXT_PX: Record<AvatarSize, number> = { sm: 10, md: 11, lg: 13, xl: 36 };

function sizeToOverlap(size: AvatarSize): number {
  return -Math.round(SIZE_PX[size] * 0.28);
}
