'use client';

import { useRef, useState } from 'react';

const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;
const DOUBLE_TAP_MS = 280;

type Transform = { scale: number; x: number; y: number };
const IDENTITY: Transform = { scale: 1, x: 0, y: 0 };

type Props = {
  children: React.ReactNode;
  /** 확대 중엔 뷰어가 좌우 스와이프를 멈춰야 한다 — 끌면 사진을 옮기는 것이지 넘기는 게 아니다. */
  onZoomedChange: (zoomed: boolean) => void;
};

/**
 * 핀치 줌 · 드래그 · 더블탭 확대.
 *
 * 확대 전에는 touch-action: pan-x 라 가로 스와이프는 브라우저(scroll-snap) 가 처리하고,
 * 두 손가락 핀치는 브라우저가 페이지를 키우지 않고 우리에게 넘어온다.
 * 확대 중에는 touch-action: none 으로 모든 손동작을 직접 받는다.
 */
export function Zoomable({ children, onZoomedChange }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [t, setT] = useState<Transform>(IDENTITY);
  const tRef = useRef(t);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; scale: number } | null>(null);
  const drag = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null);
  const lastTap = useRef(0);
  // 손가락이 닿아 있는 동안은 애니메이션 없이 바로 따라온다.
  const [touching, setTouching] = useState(false);

  function apply(next: Transform) {
    const clamped = clampPan(next, boxRef.current);
    const wasZoomed = tRef.current.scale > 1;
    tRef.current = clamped;
    setT(clamped);
    if (wasZoomed !== clamped.scale > 1) onZoomedChange(clamped.scale > 1);
  }

  function onPointerDown(e: React.PointerEvent) {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setTouching(true);
    if (pointers.current.size === 2) {
      e.currentTarget.setPointerCapture(e.pointerId);
      pinch.current = { dist: distance(pointers.current), scale: tRef.current.scale };
      drag.current = null;
    } else if (pointers.current.size === 1 && tRef.current.scale > 1) {
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { x: e.clientX, y: e.clientY, tx: tRef.current.x, ty: tRef.current.y };
    }
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && pointers.current.size >= 2) {
      const scale = Math.min(
        MAX_SCALE,
        Math.max(1, (pinch.current.scale * distance(pointers.current)) / pinch.current.dist),
      );
      apply({ ...tRef.current, scale });
    } else if (drag.current) {
      apply({
        scale: tRef.current.scale,
        x: drag.current.tx + (e.clientX - drag.current.x),
        y: drag.current.ty + (e.clientY - drag.current.y),
      });
    }
  }

  function onPointerUp(e: React.PointerEvent) {
    const wasSingle = pointers.current.size === 1 && !pinch.current;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (pointers.current.size === 0) {
      drag.current = null;
      setTouching(false);
    }

    if (e.type === 'pointerup' && wasSingle) {
      const now = Date.now();
      if (now - lastTap.current < DOUBLE_TAP_MS) {
        lastTap.current = 0;
        apply(tRef.current.scale > 1 ? IDENTITY : { scale: DOUBLE_TAP_SCALE, x: 0, y: 0 });
        return;
      }
      lastTap.current = now;
    }
    // 살짝만 키웠다 놓으면 원래대로.
    if (tRef.current.scale < 1.05 && tRef.current.scale !== 1) apply(IDENTITY);
  }

  const zoomed = t.scale > 1;

  return (
    <div
      ref={boxRef}
      className="relative h-full w-full overflow-hidden"
      style={{ touchAction: zoomed ? 'none' : 'pan-x' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <div
        className="h-full w-full will-change-transform"
        style={{
          transform: `translate3d(${t.x}px, ${t.y}px, 0) scale(${t.scale})`,
          transition: touching ? 'none' : 'transform 160ms ease-out',
        }}
      >
        {children}
      </div>
    </div>
  );
}

function distance(points: Map<number, { x: number; y: number }>): number {
  const [a, b] = Array.from(points.values());
  if (!a || !b) return 1;
  return Math.hypot(a.x - b.x, a.y - b.y) || 1;
}

/** 확대한 만큼만 옮길 수 있게 — 사진 가장자리 밖으로 끌려 나가지 않는다. */
function clampPan(t: Transform, box: HTMLElement | null): Transform {
  if (t.scale <= 1 || !box) return { scale: Math.max(1, t.scale), x: 0, y: 0 };
  const maxX = ((t.scale - 1) * box.clientWidth) / 2;
  const maxY = ((t.scale - 1) * box.clientHeight) / 2;
  return {
    scale: t.scale,
    x: Math.max(-maxX, Math.min(maxX, t.x)),
    y: Math.max(-maxY, Math.min(maxY, t.y)),
  };
}
