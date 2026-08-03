import type { Word } from './google';
import type { Box } from './types';

export type Line = { text: string; box: Box };

/** 같은 줄로 볼 세로 겹침 — 낱말 높이의 이 비율만큼 중심이 어긋나도 같은 줄로 본다. */
const CENTER_TOLERANCE = 0.4;
/** 글자 크기가 이 배수 이상 차이 나면 다른 줄 (제목과 본문이 붙어 버리는 것을 막는다). */
const HEIGHT_RATIO = 2;
/**
 * 낱말 사이 빈칸 허용치 — 줄 높이의 배수. 낱말 하나 폭보다 좁게 잡아야
 * 메뉴판의 "이름 ……… 가격" 이 한 덩어리로 뭉치지 않는다.
 */
const GAP_RATIO = 1.2;

/**
 * Vision 은 글자를 낱말 단위로 쪼개 준다. 낱말마다 번역하면 뜻이 무너지고 호출 수도
 * 늘어나므로, 세로 위치·높이가 비슷하고 가로로 붙어 있는 낱말만 한 줄로 합친다.
 * 애매하면 합치지 않는다 — 잘못 합친 줄은 번역문까지 엉키지만, 나뉜 줄은 목록에서 읽힌다.
 */
export function groupIntoLines(words: Word[]): Line[] {
  const sorted = [...words].sort((a, b) => centerY(a.box) - centerY(b.box));

  const lines: { words: Word[]; box: Box }[] = [];
  for (const word of sorted) {
    const line = lines.find((l) => belongs(l.box, word.box));
    if (line) {
      line.words.push(word);
      line.box = union(line.box, word.box);
    } else {
      lines.push({ words: [word], box: word.box });
    }
  }

  return lines
    .map((l) => ({
      text: [...l.words].sort((a, b) => a.box.x - b.box.x).map((w) => w.text).join(' '),
      box: l.box,
    }))
    .sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x);
}

function belongs(line: Box, word: Box): boolean {
  const ratio = line.h / word.h;
  if (ratio > HEIGHT_RATIO || ratio < 1 / HEIGHT_RATIO) return false;
  if (Math.abs(centerY(line) - centerY(word)) > CENTER_TOLERANCE * Math.min(line.h, word.h)) {
    return false;
  }
  // 줄의 왼쪽·오른쪽 어느 쪽에 이어 붙어도 한 줄이다.
  const gap = Math.max(word.x - (line.x + line.w), line.x - (word.x + word.w));
  return gap <= GAP_RATIO * line.h;
}

function centerY(b: Box): number {
  return b.y + b.h / 2;
}

function union(a: Box, b: Box): Box {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x,
    y,
    w: Math.max(a.x + a.w, b.x + b.w) - x,
    h: Math.max(a.y + a.h, b.y + b.h) - y,
  };
}
