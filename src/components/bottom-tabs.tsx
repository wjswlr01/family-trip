'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, CalendarDays, Map, Bookmark, type LucideIcon } from 'lucide-react';
import clsx from 'clsx';

type Tab = { href: string; label: string; Icon: LucideIcon };

const TABS: Tab[] = [
  { href: '/home', label: '홈', Icon: Home },
  { href: '/itinerary', label: '일정', Icon: CalendarDays },
  { href: '/map', label: '지도', Icon: Map },
  { href: '/saved', label: '저장', Icon: Bookmark },
];

export function BottomTabs() {
  const pathname = usePathname();

  return (
    <nav
      className="sticky bottom-0 z-40 mx-auto w-full max-w-[480px] border-t border-zinc-200 bg-white/95 backdrop-blur"
      aria-label="주 메뉴"
    >
      <ul className="grid grid-cols-4">
        {TABS.map(({ href, label, Icon }) => {
          const active = pathname === href || pathname.startsWith(href + '/');
          return (
            <li key={href}>
              <Link
                href={href}
                className={clsx(
                  'flex flex-col items-center gap-1 py-2 text-xs',
                  active ? 'text-zinc-900' : 'text-zinc-400',
                )}
                aria-current={active ? 'page' : undefined}
              >
                <Icon
                  className="h-6 w-6"
                  strokeWidth={active ? 2.25 : 1.75}
                  aria-hidden="true"
                />
                <span className={active ? 'font-medium' : ''}>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
