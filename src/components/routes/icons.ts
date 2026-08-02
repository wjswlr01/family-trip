import { Bus, Car, Footprints, Ship, TrainFront, type LucideIcon } from 'lucide-react';
import type { TravelMode, VehicleKind } from '@/lib/routes/types';

export const MODE_ICON: Record<TravelMode, LucideIcon> = {
  drive: Car,
  transit: TrainFront,
  walk: Footprints,
};

/** 기차·전철·트램은 TrainFront 로 묶는다 (노선기호로 이미 구분된다). */
export const VEHICLE_ICON: Record<VehicleKind, LucideIcon> = {
  ferry: Ship,
  bus: Bus,
  rail: TrainFront,
  other: TrainFront,
};
