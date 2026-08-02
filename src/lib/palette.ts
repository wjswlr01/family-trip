export const PROFILE_COLORS = [
  '#378ADD',
  '#1D9E75',
  '#D85A30',
  '#7F77DD',
  '#BA7517',
  '#D4537E',
] as const;

export type ProfileColor = (typeof PROFILE_COLORS)[number];

export function pickNextColor(usedColors: readonly string[]): string {
  const used = new Set(usedColors.map((c) => c.toUpperCase()));
  const available = PROFILE_COLORS.filter((c) => !used.has(c.toUpperCase()));
  if (available.length > 0) return available[0];
  return PROFILE_COLORS[usedColors.length % PROFILE_COLORS.length];
}
