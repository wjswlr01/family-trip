'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Images, CalendarClock, Bookmark, type LucideIcon } from 'lucide-react';
import clsx from 'clsx';

type Tab = { href: string; label: string; Icon: LucideIcon };

// "스케줄" 은 지도 + Day 별 리스트 통합 화면 (구 /map).
// "앨범" 은 Day 별 가족 사진 (소유자 구글 드라이브에 원본 저장).
// 준비물 · 여행 정보는 홈 맨 아래로 옮겼다 (/prep 은 /home 으로 리다이렉트).
// 4탭 고정 — 5번째 탭 절대 추가 금지.
const TABS: Tab[] = [
  { href: '/home', label: '홈', Icon: Home },
  { href: '/album', label: '앨범', Icon: Images },
  { href: '/schedule', label: '스케줄', Icon: CalendarClock },
  { href: '/saved', label: '저장', Icon: Bookmark },
];

/**
 * 하단 탭 — 시안 §"하단 탭":
 *  - 4탭 (SPEC v1.1 §2 고정), 5번째 탭 절대 추가 금지
 *  - 높이 84 + 하단 세이프에어리어 22
 *  - Border-top hairline, bg-card
 *  - 활성: accent 채색 + 13·600
 *  - 비활성: text-muted + 14·400
 */
export function BottomTabs() {
  const pathname = usePathname();

  return (
    <nav
      className="sticky bottom-0 z-40 w-full max-w-app mx-auto border-t border-hairline bg-card"
      aria-label="주 메뉴"
    >
      <ul className="grid grid-cols-4 px-2 pt-2 pb-[calc(env(safe-area-inset-bottom)+22px)]">
        {TABS.map(({ href, label, Icon }) => {
          const active = pathname === href || pathname.startsWith(href + '/');
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={clsx(
                  'flex min-h-11 flex-col items-center justify-center gap-1',
                  active ? 'text-accent' : 'text-text-muted',
                )}
              >
                <Icon
                  className="h-6 w-6"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span
                  className={
                    active
                      ? 'text-label font-semibold leading-none'
                      : 'text-body-sm font-normal leading-none'
                  }
                >
                  {label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
