import {
  Bus,
  MoreHorizontal,
  BedDouble,
  Plane,
  ShoppingBag,
  Ticket,
  Utensils,
  type LucideIcon,
} from 'lucide-react';
import type { BudgetCategory } from '@/lib/hooks/use-budget-items';

export const BUDGET_CATEGORY_ICON: Record<BudgetCategory, LucideIcon> = {
  flight: Plane,
  stay: BedDouble,
  tour: Ticket,
  food: Utensils,
  transport: Bus,
  shopping: ShoppingBag,
  etc: MoreHorizontal,
};

export const BUDGET_CATEGORY_LABEL: Record<BudgetCategory, string> = {
  flight: '항공',
  stay: '숙소',
  tour: '투어',
  food: '식비',
  transport: '교통',
  shopping: '쇼핑',
  etc: '기타',
};
