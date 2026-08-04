import { FileText, Shirt, Smartphone, Sparkles, Package, type LucideIcon } from 'lucide-react';
import type { PackingCategory } from '@/lib/hooks/use-packing';

export const PACKING_CATEGORIES: PackingCategory[] = [
  'document',
  'clothing',
  'electronics',
  'toiletry',
  'etc',
];

export const PACKING_LABEL: Record<PackingCategory, string> = {
  document: '서류',
  clothing: '의류',
  electronics: '전자기기',
  toiletry: '세면·의약',
  etc: '기타',
};

export const PACKING_ICON: Record<PackingCategory, LucideIcon> = {
  document: FileText,
  clothing: Shirt,
  electronics: Smartphone,
  toiletry: Sparkles,
  etc: Package,
};
