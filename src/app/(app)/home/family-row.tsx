import Link from 'next/link';
import { Avatar } from '@/components/ui';

export type FamilyMember = {
  id: string;
  nickname: string;
  color: string;
  avatar_url: string | null;
};

/** 가족 아바타 줄. 내 아바타를 누르면 마이페이지로 간다 (홈 헤더를 없앤 대신). */
export function FamilyRow({ members, myId }: { members: FamilyMember[]; myId: string }) {
  if (members.length === 0) return null;

  return (
    // overflow-x-auto 는 세로도 같이 자른다 — 내 아바타의 4px 링이 잘리지 않게 py 로 자리를 준다.
    <section className="flex gap-4 overflow-x-auto px-6 py-1.5 no-scrollbar">
      {members.map((m) => {
        const mine = m.id === myId;
        const body = (
          <>
            <Avatar
              nickname={m.nickname}
              color={m.color}
              avatarUrl={m.avatar_url}
              size="lg"
              ringed={mine}
            />
            <span className="max-w-14 truncate text-caption text-text-muted">{m.nickname}</span>
          </>
        );
        return mine ? (
          <Link
            key={m.id}
            href="/profile"
            aria-label="내 프로필"
            className="flex flex-none flex-col items-center gap-1.5"
          >
            {body}
          </Link>
        ) : (
          <div key={m.id} className="flex flex-none flex-col items-center gap-1.5">
            {body}
          </div>
        );
      })}
    </section>
  );
}
