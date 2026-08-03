'use client';

import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import type { TranslatedLine } from '@/lib/translate/types';

/** 겹쳐 보기에서 이보다 작아지는 글자는 덮어도 못 읽는다 — 자리 표시만 하고 글자는 뺀다. */
const MIN_FONT = 8;
/** 박스 높이에서 글자가 차지할 비율. 나머지는 위아래 여백. */
const HEIGHT_FILL = 0.78;
/** 글자 한 자의 평균 폭 ÷ 글자 크기. 폭에 맞춰 줄일 때 쓰는 어림값. */
const CHAR_WIDTH = 0.58;
/** 손가락으로 누를 수 있는 최소 크기. 메뉴판 한 줄은 이보다 얇을 때가 많다. */
const MIN_TAP = 44;

type Props = {
  src: string;
  lines: TranslatedLine[];
  /** 번역문을 사진 위에 덮는다. 기본은 꺼짐 — 메뉴판에서는 서로 겹쳐 읽기 어렵다. */
  overlay: boolean;
  activeIndex: number | null;
  onSelect: (index: number) => void;
};

/**
 * 번역한 사진. 줄마다 자리를 알고 있으므로 그 자리를 눌러 아래 목록과 짝지을 수 있다.
 *
 * 좌표는 서버에서 퍼센트로 받는다. 그래서 사진을 어떤 크기로 그려도, 핀치 줌으로 확대해도
 * 그대로 맞는다. 글자 크기만 박스의 실제 픽셀을 알아야 정해지므로 크기를 관찰한다.
 */
export function PhotoLines({ src, lines, overlay, activeIndex, onSelect }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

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

  return (
    // w-fit 으로 사진 크기에 딱 맞춘다 — 여백이 생기면 퍼센트 좌표가 어긋난다.
    <div ref={boxRef} className="relative mx-auto w-fit">
      {/* 번역 대상 사진은 blob URL 이라 next/image 로 최적화할 대상이 아니다. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="번역한 사진" className="block max-h-[62vh] max-w-full" />

      {size &&
        lines.map((line, i) => {
          const text = line.translated || line.source;
          const font = fitFont(text, line.box, size);
          const showText = overlay && font >= MIN_FONT;
          const active = activeIndex === i;

          const boxW = (line.box.w / 100) * size.w;
          const boxH = (line.box.h / 100) * size.h;

          return (
            // 누르는 자리는 줄 중심에 맞춰 44px 까지 넓히고, 보이는 테두리·번역문은
            // 줄의 실제 크기에 맞춘 자식이 맡는다. 그래서 얇은 줄도 눌리면서 강조는 어긋나지 않는다.
            <button
              key={i}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect(i);
              }}
              aria-label={`${line.source} — ${text}`}
              className="absolute flex items-center justify-center"
              style={{
                left: `${line.box.x + line.box.w / 2}%`,
                top: `${line.box.y + line.box.h / 2}%`,
                width: Math.max(boxW, MIN_TAP),
                height: Math.max(boxH, MIN_TAP),
                transform: 'translate(-50%, -50%)',
              }}
            >
              <span
                className={clsx(
                  'flex items-center justify-center overflow-hidden rounded-[2px] text-center',
                  showText && 'bg-card/85 font-semibold leading-none text-text',
                  active && 'outline outline-2 outline-accent',
                  // 겹쳐 보기가 꺼져 있으면 눌러 볼 수 있다는 것을 옅은 테두리로만 알린다.
                  !active && !overlay && 'outline outline-1 outline-accent/40',
                  active && !showText && 'bg-accent/20',
                )}
                style={{ width: boxW, height: boxH, fontSize: showText ? `${font}px` : undefined }}
              >
                {showText ? text : null}
              </span>
            </button>
          );
        })}
    </div>
  );
}

/** 박스 높이와 폭 중 더 빡빡한 쪽에 맞춘 글자 크기. 한국어는 영어보다 길어진다. */
function fitFont(
  text: string,
  box: TranslatedLine['box'],
  size: { w: number; h: number },
): number {
  const byHeight = ((box.h / 100) * size.h) * HEIGHT_FILL;
  const byWidth = text.length > 0 ? ((box.w / 100) * size.w) / (text.length * CHAR_WIDTH) : byHeight;
  return Math.floor(Math.min(byHeight, byWidth));
}
