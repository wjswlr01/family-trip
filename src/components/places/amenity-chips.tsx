import {
  Accessibility,
  Baby,
  CalendarCheck,
  CircleParking,
  Croissant,
  Dog,
  Sandwich,
  Soup,
  Sun,
  Toilet,
  type LucideIcon,
} from 'lucide-react';
import type { Amenities, AmenityKey } from '@/lib/places/api';

const CHIPS: { key: AmenityKey; icon: LucideIcon; label: string }[] = [
  { key: 'goodForChildren', icon: Baby, label: '아이 동반' },
  { key: 'wheelchairAccessibleEntrance', icon: Accessibility, label: '휠체어 입구' },
  { key: 'outdoorSeating', icon: Sun, label: '야외석' },
  { key: 'reservable', icon: CalendarCheck, label: '예약 가능' },
  { key: 'allowsDogs', icon: Dog, label: '반려동물' },
  { key: 'restroom', icon: Toilet, label: '화장실' },
  { key: 'servesBreakfast', icon: Croissant, label: '아침' },
  { key: 'servesLunch', icon: Sandwich, label: '점심' },
  { key: 'servesDinner', icon: Soup, label: '저녁' },
];

/** 구글이 참이라고 알려 준 편의정보만 칩으로. 없는 항목은 아예 렌더하지 않는다. */
export function AmenityChips({ amenities }: { amenities: Amenities | null }) {
  if (!amenities) return null;

  const chips = CHIPS.filter((c) => amenities[c.key]);
  // 무료/유료를 둘 다 보여줄 이유가 없어 주차는 칩 하나로 합친다.
  const parking = amenities.freeParking ? '무료 주차' : amenities.parking ? '주차' : null;
  if (chips.length === 0 && !parking) return null;

  return (
    <section className="flex flex-wrap gap-1.5 px-6 pt-4">
      {chips.map(({ key, icon: Icon, label }) => (
        <Chip key={key} icon={Icon} label={label} />
      ))}
      {parking && <Chip icon={CircleParking} label={parking} />}
    </section>
  );
}

function Chip({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-pill border border-hairline bg-card px-2.5 py-1 text-caption text-text">
      <Icon className="h-3.5 w-3.5 text-text-muted" strokeWidth={1.5} />
      {label}
    </span>
  );
}
