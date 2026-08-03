'use client';

import clsx from 'clsx';
import { Route } from 'lucide-react';
import { CATEGORIES, CATEGORY_ICON, CATEGORY_LABEL } from '@/components/places/category';
import { catColorToken } from '@/lib/map/style';
import type { PlaceCategory } from '@/lib/hooks/use-places';

type Props = {
  itinerary: boolean;
  onToggleItinerary: () => void;
  cats: Set<PlaceCategory>;
  onToggleCat: (cat: PlaceCategory) => void;
};

/**
 * 지도 위에 겹쳐 두는 레이어 토글 (SPEC §3.4.1).
 * "일정" 은 이 Day 의 번호 마커·경로선, 나머지는 아직 배치 안 한 저장 장소다.
 * 서로 독립이라 라디오가 아니라 다중 토글이다.
 */
export function MapFilters({ itinerary, onToggleItinerary, cats, onToggleCat }: Props) {
  // 오른쪽 여백(pr-14)은 지도 확대 버튼(RIGHT_TOP) 자리다.
  return (
    <div className="no-scrollbar flex gap-1.5 overflow-x-auto py-3 pl-4 pr-14">
      <Chip active={itinerary} onClick={onToggleItinerary} icon={Route} label="일정" />
      {CATEGORIES.map((cat) => (
        <Chip
          key={cat}
          active={cats.has(cat)}
          onClick={() => onToggleCat(cat)}
          icon={CATEGORY_ICON[cat]}
          label={CATEGORY_LABEL[cat]}
          activeColor={`var(${catColorToken(cat)})`}
        />
      ))}
    </div>
  );
}

function Chip({
  active,
  onClick,
  icon: Icon,
  label,
  activeColor,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
  /** 켜졌을 때의 배경색. 저장 카테고리는 지도 핀과 같은 색으로 맞춘다. */
  activeColor?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={clsx(
        'flex h-8 flex-none items-center gap-1 rounded-pill px-2.5 text-caption font-semibold shadow-fab',
        active ? 'text-white' : 'border border-hairline bg-card text-text-muted',
      )}
      style={active ? { backgroundColor: activeColor ?? 'var(--color-accent)' } : undefined}
    >
      <Icon className="h-3.5 w-3.5" strokeWidth={1.5} />
      {label}
    </button>
  );
}
