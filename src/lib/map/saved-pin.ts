import type { PlaceCategory } from '@/lib/hooks/use-places';

/**
 * 카테고리 글리프 path — lucide-react (ISC) 의 Utensils / Coffee / Landmark 아이콘에서
 * 가져왔다. 리액트 컴포넌트는 구글 마커 아이콘(데이터 URL)에 넣을 수 없어 path 만 옮긴다.
 * 원본은 24×24 좌표계다.
 */
const GLYPH: Record<PlaceCategory, string> = {
  food:
    '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/>' +
    '<path d="M7 2v20"/>' +
    '<path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
  cafe:
    '<path d="M10 2v2"/><path d="M14 2v2"/>' +
    '<path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/>' +
    '<path d="M6 2v2"/>',
  sight:
    '<path d="M10 18v-7"/>' +
    '<path d="M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z"/>' +
    '<path d="M14 18v-7"/><path d="M18 18v-7"/><path d="M3 22h18"/><path d="M6 18v-7"/>',
  // 핀 안에 또 핀(MapPin)을 넣으면 무슨 모양인지 안 읽힌다. 점으로 대신한다.
  etc: '<circle cx="12" cy="12" r="4"/>',
};

/** 핀 실제 렌더 크기(px). anchor 는 꼬리 끝이라 x 는 절반, y 는 높이 끝이다. */
export const SAVED_PIN_SIZE = { w: 21, h: 27 } as const;

const BODY =
  'M13 1.5a9.5 9.5 0 0 0-9.5 9.5c0 6.5 9.5 21 9.5 21s9.5-14.5 9.5-21A9.5 9.5 0 0 0 13 1.5Z';

/**
 * 저장 장소 마커용 물방울 핀. 속은 카드색으로 비우고 테두리·글리프만 카테고리 색이라
 * 채워진 번호 마커보다 연하게 보인다 (SPEC §3.4.1).
 * CSS 변수는 데이터 URL 안에서 풀리지 않으므로 색은 cssVar 로 미리 뽑아 넘긴다.
 */
export function savedPinUrl(category: PlaceCategory, color: string, body: string): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SAVED_PIN_SIZE.w}" ` +
    `height="${SAVED_PIN_SIZE.h}" viewBox="0 0 26 34">` +
    `<path d="${BODY}" fill="${body}" stroke="${color}" stroke-width="1.6"/>` +
    `<g transform="translate(7.7 5.5) scale(.44)" fill="none" stroke="${color}" ` +
    `stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">${GLYPH[category]}</g>` +
    `</svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}
