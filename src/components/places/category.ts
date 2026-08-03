import { Coffee, Landmark, MapPin, Utensils, type LucideIcon } from 'lucide-react';
import type { PlaceCategory } from '@/lib/hooks/use-places';

/** 화면에 늘어놓을 때의 순서 (필터 칩 등). */
export const CATEGORIES: PlaceCategory[] = ['food', 'cafe', 'sight', 'etc'];

export const CATEGORY_ICON: Record<PlaceCategory, LucideIcon> = {
  food: Utensils,
  cafe: Coffee,
  sight: Landmark,
  etc: MapPin,
};

export const CATEGORY_LABEL: Record<PlaceCategory, string> = {
  food: '맛집',
  cafe: '카페',
  sight: '명소',
  etc: '기타',
};
