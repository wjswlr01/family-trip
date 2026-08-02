// 개인색 팔레트 — Claude Design 시안값 (dad / mom / son / daughter / aunt / spare)
// CSS 토큰 `--color-member-*` 과 일치. docs/DESIGN_TOKENS.md §1.5 참고.
export const PROFILE_COLORS = [
  '#D9772B',
  '#C0496F',
  '#6B5BD2',
  '#1D9E75',
  '#B45309',
  '#2F7FBF',
] as const;

export type ProfileColor = (typeof PROFILE_COLORS)[number];

export function pickNextColor(usedColors: readonly string[]): string {
  const used = new Set(usedColors.map((c) => c.toUpperCase()));
  const available = PROFILE_COLORS.filter((c) => !used.has(c.toUpperCase()));
  if (available.length > 0) return available[0];
  return PROFILE_COLORS[usedColors.length % PROFILE_COLORS.length];
}
