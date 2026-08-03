'use client';

import { useRef } from 'react';
import { Maximize2, X } from 'lucide-react';
import type { TranslatedLine } from '@/lib/translate/types';

/** 아래로 이만큼 끌면 닫는다. 스크롤과 헷갈리지 않을 만큼 넉넉히. */
const SWIPE_CLOSE = 60;

type Props = {
  line: TranslatedLine;
  onBig: (text: string) => void;
  onClose: () => void;
};

/**
 * 사진에서 누른 줄을 알려 주는 하단 팝업. 시트가 아니라 스낵바다 — 사진이 가려지면
 * 다음 줄을 이어서 누를 수 없으므로, 어둡게 덮지도 않고 스크롤을 막지도 않는다.
 */
export function LinePopup({ line, onBig, onClose }: Props) {
  const startY = useRef<number | null>(null);

  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-[calc(var(--spacing-tabbar)+8px)] z-40 mx-auto w-full max-w-app px-3"
      onTouchStart={(e) => {
        startY.current = e.touches[0]?.clientY ?? null;
      }}
      onTouchMove={(e) => {
        const y = e.touches[0]?.clientY;
        if (startY.current === null || y === undefined) return;
        if (y - startY.current > SWIPE_CLOSE) {
          startY.current = null;
          onClose();
        }
      }}
    >
      <div className="flex items-center gap-2 rounded-card bg-card p-3 shadow-sheet">
        <div className="min-w-0 flex-1">
          <p className="truncate t-xs text-text-muted">{line.source}</p>
          <p className="t-lg font-semibold text-text">{line.translated || line.source}</p>
        </div>
        <button
          type="button"
          onClick={() => onBig(line.translated || line.source)}
          aria-label="크게 보기"
          className="grid h-11 w-11 flex-none place-items-center rounded-button bg-accent text-white"
        >
          <Maximize2 className="h-5 w-5" strokeWidth={2} />
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="닫기"
          className="grid h-11 w-11 flex-none place-items-center rounded-button text-text-muted"
        >
          <X className="h-5 w-5" strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
}
