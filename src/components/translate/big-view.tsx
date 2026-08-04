'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

const MAX_PX = 48;
const MIN_PX = 32;

// 발음은 영어보다 한 단계 작게 — 화면에서 "영어를 크게, 발음은 부담 없이 확인" 이 목적.
const PRON_RATIO = 0.7;

/**
 * "크게 보기" — 직원에게 화면을 그대로 내미는 용도라 번역문 하나만 띄운다.
 * 흰 배경 + 검정 글자가 가장 잘 읽히고, 밝은 실내·야외 모두에서 버틴다.
 * 닫기 버튼은 하나뿐이고, 가로로 돌려도 글자가 잘리지 않게 크기를 줄여 맞춘다.
 *
 * 부모님이 직접 소리 내어 읽고 싶은 경우엔 아래에 한글 발음을 함께 크게 띄운다.
 */
export function BigView({
  text,
  pronunciation,
  onClose,
}: {
  text: string;
  pronunciation?: string | null;
  onClose: () => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);
  const pronRef = useRef<HTMLParagraphElement>(null);
  const [size, setSize] = useState(MAX_PX);

  const fit = useCallback(() => {
    const box = boxRef.current;
    const el = textRef.current;
    if (!box || !el) return;
    let px = MAX_PX;
    const apply = (n: number) => {
      el.style.fontSize = `${n}px`;
      if (pronRef.current) pronRef.current.style.fontSize = `${Math.round(n * PRON_RATIO)}px`;
    };
    apply(px);
    // scrollHeight 는 자식 두 개(영어·발음)를 합친 높이라 발음까지 함께 맞춘다.
    while (px > MIN_PX && box.scrollHeight > box.clientHeight) {
      px -= 2;
      apply(px);
    }
    setSize(px);
  }, []);

  useLayoutEffect(fit, [fit, text, pronunciation]);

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
      className="fixed inset-0 z-60 flex flex-col bg-card"
    >
      <div ref={boxRef} className="flex flex-1 flex-col items-center justify-center gap-4 overflow-hidden px-6">
        <p
          ref={textRef}
          style={{ fontSize: `${size}px` }}
          className="max-w-full text-center font-semibold leading-tight text-contrast"
        >
          {text}
        </p>
        {pronunciation && (
          <p
            ref={pronRef}
            style={{ fontSize: `${Math.round(size * PRON_RATIO)}px` }}
            className="max-w-full text-center font-semibold leading-tight text-text-muted"
          >
            {pronunciation}
          </p>
        )}
      </div>
      <div className="px-6 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-2">
        <button
          type="button"
          onClick={onClose}
          className="flex h-16 w-full items-center justify-center gap-2 rounded-button bg-contrast text-title font-semibold text-white"
        >
          <X className="h-6 w-6" strokeWidth={2} />
          닫기
        </button>
      </div>
    </div>
  );
}
