'use client';

import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type { TranslatedLine } from '@/lib/translate/types';

/**
 * 이보다 작아지는 줄은 덮어도 못 읽으니 오버레이에서 빼고 아래 목록에만 남긴다.
 *
 * 기준을 본문 크기(12px)로 두면 안 된다. 폭 390px 화면에 사진을 꽉 채워도 메뉴판 한 줄은
 * 13px 안팎이고, 한국어는 영어보다 길어서 대부분의 줄이 그 아래로 내려간다. 핀치 줌으로
 * 키울 수 있으므로 1배에서 8px 이면 확대해서 읽을 수 있는 크기로 본다.
 */
const MIN_FONT = 8;
/** 박스 높이에서 글자가 차지할 비율. 나머지는 위아래 여백. */
const HEIGHT_FILL = 0.78;
/** 글자 한 자의 평균 폭 ÷ 글자 크기. 폭에 맞춰 줄일 때 쓰는 어림값. */
const CHAR_WIDTH = 0.58;

type Props = {
  src: string;
  lines: TranslatedLine[];
  /** 오버레이에서 빠진 줄 수를 부모(전체 텍스트 안내)에 알린다. */
  onHiddenCount?: (n: number) => void;
};

/**
 * 사진 위 제자리 번역. 원문이 있던 자리에 반투명 박스를 얹어 번역문을 넣는다.
 *
 * 좌표는 서버에서 퍼센트로 받는다. 그래서 사진을 어떤 크기로 그려도 맞고, 핀치 줌으로
 * 확대해도 함께 커진다. 글자 크기만 박스의 실제 픽셀 크기를 알아야 정해지므로 컨테이너
 * 폭을 관찰해서 다시 계산한다.
 */
export function PhotoOverlay({ src, lines, onHiddenCount }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [show, setShow] = useState(true);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const r = entry.contentRect;
      setSize({ w: r.width, h: r.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const drawn = size
    ? lines
        .map((line) => ({ line, font: fitFont(line.translated, line.box, size) }))
        .filter((d) => d.font >= MIN_FONT)
    : [];

  useEffect(() => {
    if (size) onHiddenCount?.(lines.length - drawn.length);
  }, [size, lines.length, drawn.length, onHiddenCount]);

  return (
    <div className="relative">
      <div ref={boxRef} className="relative">
        {/* 번역 대상 사진은 blob URL 이라 next/image 로 최적화할 대상이 아니다. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="번역한 사진" className="block w-full" />

        {show &&
          drawn.map(({ line, font }, i) => (
            <span
              key={i}
              className="absolute flex items-center justify-center overflow-hidden rounded-[2px] bg-card/85 text-center font-semibold leading-none text-text"
              style={{
                left: `${line.box.x}%`,
                top: `${line.box.y}%`,
                width: `${line.box.w}%`,
                height: `${line.box.h}%`,
                fontSize: `${font}px`,
              }}
            >
              {line.translated}
            </span>
          ))}
      </div>

      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        className="absolute bottom-2 right-2 flex h-11 items-center gap-1.5 rounded-button bg-scrim px-3 t-sm font-semibold text-white"
      >
        {show ? (
          <EyeOff className="h-5 w-5" strokeWidth={1.5} />
        ) : (
          <Eye className="h-5 w-5" strokeWidth={1.5} />
        )}
        {show ? '원문 보기' : '번역 보기'}
      </button>
    </div>
  );
}

/** 박스 높이와 폭 중 더 빡빡한 쪽에 맞춘 글자 크기. 한국어는 영어보다 길어진다. */
function fitFont(
  text: string,
  box: TranslatedLine['box'],
  size: { w: number; h: number },
): number {
  const boxW = (box.w / 100) * size.w;
  const boxH = (box.h / 100) * size.h;
  const byHeight = boxH * HEIGHT_FILL;
  const byWidth = text.length > 0 ? boxW / (text.length * CHAR_WIDTH) : byHeight;
  return Math.floor(Math.min(byHeight, byWidth));
}
