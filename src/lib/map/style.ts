import type { PlaceCategory } from '@/lib/hooks/use-places';
import type { TravelMode } from '@/lib/routes/types';

/** 구글 지도 오버레이에는 Tailwind 클래스를 쓸 수 없어 @theme 토큰 값을 직접 읽는다. */
export function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** Day 별 마커·경로선 색 (SPEC §3.4.1). 여행이 6일을 넘으므로 6색을 순환한다. */
export function dayColorToken(dayNo: number): string {
  return `--color-day-${((dayNo % 6) + 6) % 6}`;
}

/** CSS 로 쓸 때. 구글 오버레이에는 cssVar(dayColorToken(n)) 로 실제 값을 넘긴다. */
export function dayColorCss(dayNo: number): string {
  return `var(${dayColorToken(dayNo)})`;
}

/** 저장 장소 핀 색 — 번호 마커(Day 색)와 헷갈리지 않게 계열을 달리 잡았다. */
export function catColorToken(category: PlaceCategory): string {
  return `--color-cat-${category}`;
}

/** 카테고리 라벨 글자색 — 지도 위 필터 칩과 리스트 카드가 같은 색을 써야 한다. */
export function catColorCss(category: PlaceCategory): string {
  return `var(${catColorToken(category)})`;
}

/** 수단별 선 스타일 (SPEC §3.4): 차량 실선 / 대중교통 점선 / 도보 짧은 점선. */
export function strokeFor(mode: TravelMode, strokeColor: string): google.maps.PolylineOptions {
  if (mode === 'drive') {
    return { strokeColor, strokeOpacity: 1, strokeWeight: 4, zIndex: 1 };
  }
  const dash: google.maps.Symbol = {
    path: 'M 0,-1 0,1',
    strokeColor,
    strokeOpacity: 1,
    strokeWeight: 4,
    scale: mode === 'transit' ? 3 : 1.5,
  };
  return {
    strokeOpacity: 0,
    zIndex: 1,
    icons: [{ icon: dash, offset: '0', repeat: mode === 'transit' ? '16px' : '8px' }],
  };
}
