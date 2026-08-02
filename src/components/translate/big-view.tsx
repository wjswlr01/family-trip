'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

const MAX_PX = 48;
const MIN_PX = 32;

/**
 * "크게 보기" — 직원에게 화면을 그대로 내미는 용도라 번역문 하나만 띄운다.
 * 흰 배경 + 검정 글자가 가장 잘 읽히고, 밝은 실내·야외 모두에서 버틴다.
 * 닫기 버튼은 하나뿐이고, 가로로 돌려도 글자가 잘리지 않게 크기를 줄여 맞춘다.
 */
export function BigView({ text, onClose }: { text: string; onClose: () => void }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);
  const [size, setSize] = useState(MAX_PX);

  const fit = useCallback(() => {
    const box = boxRef.current;
    const el = textRef.current;
    if (!box || !el) return;
    let px = MAX_PX;
    el.style.fontSize = `${px}px`;
    while (px > MIN_PX && el.scrollHeight > box.clientHeight) {
      px -= 2;
      el.style.fontSize = `${px}px`;
    }
    setSize(px);
  }, []);

  useLayoutEffect(fit, [fit, text]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    // 가로/세로 전환에도 다시 맞춘다.
    window.addEventListener('resize', fit);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', fit);
      document.body.style.overflow = '';
    };
  }, [onClose, fit]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="크게 보기"
      className="fixed inset-0 z-60 flex flex-col bg-white"
    >
      <div ref={boxRef} className="flex flex-1 items-center justify-center overflow-hidden px-6">
        <p
          ref={textRef}
          style={{ fontSize: `${size}px` }}
          className="max-h-full text-center font-semibold leading-tight text-[#111111]"
        >
          {text}
        </p>
      </div>
      <div className="px-6 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-2">
        <button
          type="button"
          onClick={onClose}
          className="flex h-16 w-full items-center justify-center gap-2 rounded-button bg-[#111111] text-[20px] font-semibold text-white"
        >
          <X className="h-6 w-6" strokeWidth={2} />
          닫기
        </button>
      </div>
    </div>
  );
}
