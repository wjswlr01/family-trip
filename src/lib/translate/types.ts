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
