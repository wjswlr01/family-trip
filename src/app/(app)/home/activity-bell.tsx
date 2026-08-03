'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import { Bell } from 'lucide-react';
import { Avatar, BottomSheet } from '@/components/ui';
import { relativeTime } from '@/lib/relative-time';
import { useCurrentTrip } from '@/lib/hooks/use-current-trip';
import {
  activityText,
  useActivity,
  useActivitySeen,
  useMarkActivitySeen,
  type ActivityItem,
} from '@/lib/hooks/use-activity';

/**
 * 커버 우측 상단의 활동 알림. 예전엔 이 자리가 여행 설정(톱니)이었는데,
 * 설정은 한 번 맞추면 다시 안 들어가는 화면이라 마이페이지로 옮기고
 * 매일 볼 것(가족이 무엇을 했는지)을 여기 둔다.
 */
export function ActivityBell({ myId }: { myId: string }) {
  const router = useRouter();
  const tripQ = useCurrentTrip();
  const tripId = tripQ.data?.id;

  const activityQ = useActivity(tripId);
  const seenQ = useActivitySeen(tripId);
  const markSeen = useMarkActivitySeen(tripId);

  const [open, setOpen] = useState(false);
  // 열 때의 "마지막 확인 시각"을 붙잡아 둔다 — 열자마자 읽음 처리하면
  // 새 활동 강조가 그 순간 사라져 무엇이 새것인지 알 수 없다.
  const [threshold, setThreshold] = useState<string | null>(null);

  const items = activityQ.data ?? [];
  // 내가 한 일로는 빨간 점을 켜지 않는다.
  const newest = items.find((it) => it.actorId !== myId);
  const hasUnseen =
    !seenQ.isLoading && !!newest && (!seenQ.data || newest.created_at > seenQ.data);

  function onOpen() {
    setThreshold(seenQ.data ?? null);
    markSeen();
    setOpen(true);
  }

  function onPick(item: ActivityItem) {
    setOpen(false);
    router.push(item.href);
  }

  return (
    <>
      <button
        type="button"
        onClick={onOpen}
        aria-label={hasUnseen ? '활동 알림 (새 활동 있음)' : '활동 알림'}
        className="relative grid h-11 w-11 place-items-center rounded-pill bg-card/85 text-text shadow-fab backdrop-blur-sm"
      >
        <Bell className="h-5 w-5" strokeWidth={1.5} />
        {hasUnseen && (
          <span className="absolute right-2.5 top-2.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-danger" />
        )}
      </button>

      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title="가족 활동"
        description="최근 30건"
      >
        {activityQ.isLoading ? (
          <p className="py-6 text-center text-body-sm text-text-muted">불러오는 중…</p>
        ) : items.length === 0 ? (
          <p className="py-6 text-center text-body-sm text-text-muted">
            아직 활동이 없어요. 장소를 저장하거나 코멘트를 남겨 보세요.
          </p>
        ) : (
          // 30건이 화면을 넘기므로 시트 안에서만 스크롤한다.
          <ul className="-mx-2 max-h-[60vh] overflow-y-auto px-2">
            {items.map((it) => {
              const fresh = it.actorId !== myId && (!threshold || it.created_at > threshold);
              return (
                <li key={it.key}>
                  <button
                    type="button"
                    onClick={() => onPick(it)}
                    className={clsx(
                      'flex w-full items-start gap-3 rounded-card px-2 py-3 text-left',
                      fresh && 'bg-accent-subtle',
                    )}
                  >
                    <Avatar
                      nickname={it.actor?.nickname ?? '?'}
                      color={it.actor?.color ?? 'var(--color-text-muted)'}
                      avatarUrl={it.actor?.avatar_url}
                      size="lg"
                    />
                    <span className="min-w-0 flex-1 text-body-sm text-text-muted">
                      <span className="font-semibold text-text">
                        {it.actor?.nickname ?? '알 수 없음'}님이{' '}
                      </span>
                      {activityText(it)}
                      <span className="tabular"> · {relativeTime(it.created_at)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </BottomSheet>
    </>
  );
}
