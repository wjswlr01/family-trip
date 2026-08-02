import { Coffee, Landmark, MapPin, Utensils, type LucideIcon } from 'lucide-react';
import type { PlaceCategory } from '@/lib/hooks/use-places';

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
