'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Languages } from 'lucide-react';

/**
 * 번역 FAB — 하단 탭은 4개 고정이라(SPEC §2) 다섯 번째 탭 대신 모든 화면
 * 우하단에 띄운다. 56×56 은 부모님 기준 최소 탭 타깃(--spacing-tap-translate).
 *
 * 앱 컨테이너가 max-w-[480px] 가운데 정렬이라, fixed 를 그대로 쓰면 넓은 화면에서
 * 창 오른쪽 끝에 붙는다. 같은 폭의 투명 레이어를 깔고 그 안에서 오른쪽에 붙인다.
 */
export function TranslateFab() {
  const pathname = usePathname();
  if (pathname.startsWith('/translate')) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-[480px]">
      <div className="relative mb-[calc(var(--spacing-tabbar)+16px)] flex justify-end pr-4">
        <Link
          href="/translate"
          aria-label="번역"
          className="pointer-events-auto grid h-14 w-14 place-items-center rounded-pill bg-accent text-white shadow-fab"
        >
          <Languages className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
