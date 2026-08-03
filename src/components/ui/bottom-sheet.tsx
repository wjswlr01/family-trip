'use client';

import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';

/** 이만큼 아래로 끌면 닫는다. 스크롤과 헷갈리지 않을 만큼 넉넉하게 잡았다. */
const DISMISS_PX = 96;

type Props = {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  ariaLabel?: string;
  /**
   * 이미 열려 있는 다른 시트 **위에** 겹쳐 띄운다 (예: 편집 시트 위의 삭제 확인).
   * 아래 시트를 덮도록 z 를 올리고, 스크롤 잠금은 건너뛴다 — 이 시트가 닫힐 때
   * 잠금을 풀면 아직 열려 있는 아래 시트 뒤로 본문이 다시 스크롤된다.
   */
  stacked?: boolean;
};

/**
 * 바텀시트 — 시안 §"바텀시트":
 *  - radius-sheet(24) 상단만
 *  - 그랩바 40×4 #DDDDDD 상단
 *  - 스크림 #222222 42% (var(--color-scrim))
 *  - 상단 패딩 8 / 하단 세이프에어리어 26
 *  - shadow-sheet
 *  - ESC · scrim 클릭 · 그랩바를 아래로 스와이프하면 닫힘
 */
export function BottomSheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  ariaLabel,
  stacked = false,
}: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    if (stacked) return () => window.removeEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose, stacked]);

  // 그랩바·제목 영역만 드래그 손잡이로 쓴다. 본문까지 잡으면 스크롤이 죽는다.
  const startYRef = useRef<number | null>(null);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);

  if (!open) return null;

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    startYRef.current = e.clientY;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (startYRef.current === null) return;
    // 위로는 끌리지 않는다 — 시트는 이미 화면 바닥에 붙어 있다.
    setDragY(Math.max(0, e.clientY - startYRef.current));
  }
  function onPointerUp() {
    if (startYRef.current === null) return;
    startYRef.current = null;
    setDragging(false);
    if (dragY > DISMISS_PX) onClose();
    setDragY(0);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel ?? title}
      className={clsx('fixed inset-0 flex justify-center', stacked ? 'z-[60]' : 'z-50')}
    >
      {/* Scrim */}
      <button
        type="button"
        aria-label="닫기"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-scrim"
      />
      {/* Sheet */}
      <div
        className={clsx(
          'relative mt-auto w-full max-w-app bg-card',
          'rounded-t-sheet shadow-sheet',
          'pb-[calc(env(safe-area-inset-bottom)+26px)] pt-2',
          // 클래스를 껐다 켜면 등장 애니메이션이 다시 재생된다. 항상 붙여 둔다.
          'animate-in slide-in-from-bottom duration-200',
        )}
        style={{
          transform: dragY ? `translateY(${dragY}px)` : undefined,
          transition: dragging ? 'none' : 'transform 180ms ease-out',
        }}
      >
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="cursor-grab touch-none pb-1 active:cursor-grabbing"
        >
          <div className="mx-auto mb-3.5 h-1 w-10 rounded-full bg-text-disabled" />
          {(title || description) && (
            <div className="flex flex-col gap-1.5 px-6">
              {title && <div className="text-h3 font-semibold text-text">{title}</div>}
              {description && <div className="text-body-sm text-text-muted">{description}</div>}
            </div>
          )}
        </div>
        <div className="px-6">{children}</div>
        {footer && <div className="mt-5 px-6">{footer}</div>}
      </div>
    </div>
  );
}
