/** 한국어 ⇄ English 딱 두 방향. 언어 드롭다운은 만들지 않는다 (SPEC §8.4). */
export type Direction = 'ko-en' | 'en-ko';

export type TranslateResult = {
  source: string;
  translated: string;
};

/** 사각형. 서버에서는 이미지 픽셀, 응답에서는 이미지 크기에 대한 퍼센트(0~100). */
export type Box = { x: number; y: number; w: number; h: number };

export type TranslatedLine = {
  source: string;
  translated: string;
  /** 원문이 있던 자리 — 퍼센트라서 화면에 어떤 크기로 그려도 그대로 맞는다. */
  box: Box;
};

export type ImageTranslateResult = TranslateResult & { lines: TranslatedLine[] };

/**
 * 사진 한 장을 줄 단위로 번역하면 잔글씨(카드 수수료·일요일 서비스 차지 같은)가
 * 목록 아래에 묻힌다. 그 사진이 무엇이고 무엇을 조심해야 하는지 LLM 이 정리한 결과.
 */
export type PhotoSummary = {
  kind: 'menu' | 'sign' | 'notice' | 'other';
  summary: string;
  categories: { name: string; items: string[] }[];
  /** 돈·주의 관련. 이 기능의 핵심이므로 비어 있어도 필드는 유지한다. */
  cautions: string[];
  recommendations: string[];
};

export const LANG: Record<Direction, { from: string; to: string }> = {
  'ko-en': { from: 'ko', to: 'en' },
  'en-ko': { from: 'en', to: 'ko' },
};

/** 번역이 실패하면 구글 번역 앱(웹)으로 넘긴다 — 빈손으로 돌려보내지 않는다. */
export function googleTranslateUrl(text: string, direction: Direction): string {
  const { from, to } = LANG[direction];
  const q = encodeURIComponent(text.slice(0, 1000));
  return `https://translate.google.com/?sl=${from}&tl=${to}&text=${q}&op=translate`;
}
